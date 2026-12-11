import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { Router } from "express";
import type { Request, RequestHandler, Response } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { parseSubcategoryInputs, subcategorySlug } from "../adminServiceValidation";
import { Booking } from "../models/Booking";
import { Category } from "../models/Category";
import { Service } from "../models/Service";
import { Slot } from "../models/Slot";
import { Subcategory } from "../models/Subcategory";
import { ensureServiceCategory } from "../seedCategories";
import { serviceImageDirectory, serviceImagePathPrefix } from "../serviceImageStorage";

const router = Router();
const imageTypes = new Map([
  ["image/jpeg", { extension: ".jpg", valid: (data: Buffer) => data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff }],
  ["image/png", { extension: ".png", valid: (data: Buffer) => data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) }],
  ["image/webp", { extension: ".webp", valid: (data: Buffer) => data.toString("ascii", 0, 4) === "RIFF" && data.toString("ascii", 8, 12) === "WEBP" }],
]);

class ServiceRequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => {
      mkdir(serviceImageDirectory, { recursive: true })
        .then(() => callback(null, serviceImageDirectory))
        .catch((error: unknown) => callback(error as Error, serviceImageDirectory));
    },
    filename: (_req, file, callback) => {
      const imageType = imageTypes.get(file.mimetype);
      if (!imageType) {
        callback(new ServiceRequestError("Upload a JPEG, PNG, or WebP image.", 400), "");
        return;
      }
      callback(null, `${randomUUID()}${imageType.extension}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 4, fieldSize: 100 * 1024 },
  fileFilter: (_req, file, callback) => {
    if (!imageTypes.has(file.mimetype)) {
      callback(new ServiceRequestError("Upload a JPEG, PNG, or WebP image.", 400));
      return;
    }
    callback(null, true);
  },
});

const uploadServiceImage: RequestHandler = (req, res, next) => {
  upload.single("image")(req, res, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      res.status(400).json({
        message: error.code === "LIMIT_FILE_SIZE"
          ? "Service images must be 5 MB or smaller."
          : "Upload one service image at a time.",
      });
      return;
    }
    if (error instanceof ServiceRequestError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    if (error) {
      next(error);
      return;
    }
    next();
  });
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= maxLength;
}

function isPrice(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function validObjectId(value: string, res: Response, label: string) {
  if (mongoose.isValidObjectId(value)) return true;
  res.status(400).json({ message: `Invalid ${label} ID.` });
  return false;
}

async function validateUploadedImage(req: Request, res: Response) {
  if (!req.file) return true;
  const imageType = imageTypes.get(req.file.mimetype);
  const bytes = await readFile(req.file.path);
  if (!imageType || !imageType.valid(bytes)) {
    await unlink(req.file.path);
    res.status(400).json({ message: "The uploaded file is not a valid JPEG, PNG, or WebP image." });
    return false;
  }
  return true;
}

async function removeUploadedImage(req: Request) {
  if (!req.file) return;
  try {
    await unlink(req.file.path);
  } catch (error) {
    if (isRecord(error) && error.code === "ENOENT") return;
    throw error;
  }
}

async function refreshStartingPrice(categoryId: mongoose.Types.ObjectId, session: mongoose.ClientSession) {
  const subcategories = await Subcategory.find({
    categoryId,
    status: "Active",
    price: { $ne: null },
  }).select("price").session(session).lean();
  if (subcategories.length === 0) return;
  const startingPrice = Math.min(...subcategories.map((subcategory) => subcategory.price ?? Number.POSITIVE_INFINITY));
  const category = await Category.findById(categoryId).select("serviceId").session(session);
  if (category) {
    await Service.updateOne({ _id: category.serviceId }, { $set: { price: startingPrice } }, { session });
  }
}

router.get("/", async (_req, res, next) => {
  try {
    const services = await Service.find().sort({ createdAt: -1 }).lean();
    const categories = await Category.find({
      serviceId: { $in: services.map((service) => service._id) },
    }).select("_id serviceId status").lean();
    const categoryByService = new Map(categories.map((category) => [
      category.serviceId.toString(),
      category,
    ]));
    res.json({
      services: services.map((service) => ({
        ...service,
        categoryId: categoryByService.get(service._id.toString())?._id ?? null,
        categoryStatus: categoryByService.get(service._id.toString())?.status ?? "Inactive",
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/", uploadServiceImage, async (req, res, next) => {
  const body = isRecord(req.body) ? req.body : {};
  const { name, description } = body;
  const subcategories = parseSubcategoryInputs(body.subcategories);
  if (!isNonEmptyString(name, 100) || !isNonEmptyString(description, 1000) || !subcategories) {
    try {
      await removeUploadedImage(req);
    } catch (error) {
      next(error);
      return;
    }
    res.status(400).json({ message: "Provide a service name, description, image, and at least one valid sub-category." });
    return;
  }
  if (!req.file) {
    res.status(400).json({ message: "Choose an image for the main service." });
    return;
  }
  try {
    if (!(await validateUploadedImage(req, res))) return;
    const session = await mongoose.startSession();
    try {
      const created = await session.withTransaction(async () => {
        const [createdService] = await Service.create([{
          name: name.trim(),
          category: "Home services",
          description: description.trim(),
          image: `${serviceImagePathPrefix}${path.basename(req.file!.filename)}`,
          price: Math.min(...subcategories.map((subcategory) => subcategory.price)),
          status: "Active",
        }], { session });
        const category = await ensureServiceCategory(createdService, session, false);
        const records = subcategories.map((subcategory) => ({
          categoryId: category._id,
          name: subcategory.name,
          slug: subcategorySlug(subcategory.name, new mongoose.Types.ObjectId().toString().slice(-8)),
          description: subcategory.description,
          price: subcategory.price,
          includes: [],
          duration: "",
          status: "Active" as const,
        }));
        await Subcategory.create(records, { session });
        return { service: createdService, categoryId: category._id };
      });
      if (!created) throw new Error("The service could not be created.");
      res.status(201).json({ service: { ...created.service.toObject(), categoryId: created.categoryId } });
    } catch (error) {
      await removeUploadedImage(req);
      throw error;
    } finally {
      await session.endSession();
    }
  } catch (error) {
    try {
      await removeUploadedImage(req);
    } catch (cleanupError) {
      next(cleanupError);
      return;
    }
    if (error instanceof ServiceRequestError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    next(error);
  }
});

router.get("/:serviceId", async (req, res, next) => {
  if (!validObjectId(req.params.serviceId, res, "service")) return;
  try {
    const service = await Service.findById(req.params.serviceId).lean();
    if (!service) {
      res.status(404).json({ message: "Service not found." });
      return;
    }
    const category = await Category.findOne({ serviceId: service._id }).select("_id status").lean();
    res.json({
      service: {
        ...service,
        categoryId: category?._id ?? null,
        categoryStatus: category?.status ?? "Inactive",
      },
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/:serviceId", uploadServiceImage, async (req, res, next) => {
  const serviceId = Array.isArray(req.params.serviceId) ? req.params.serviceId[0] : req.params.serviceId;
  if (!serviceId || !validObjectId(serviceId, res, "service")) {
    try {
      await removeUploadedImage(req);
    } catch (error) {
      next(error);
    }
    return;
  }
  const body = isRecord(req.body) ? req.body : {};
  const { name, description, status } = body;
  const update: Record<string, string> = {};
  if (name !== undefined) {
    if (!isNonEmptyString(name, 100)) {
      try {
        await removeUploadedImage(req);
      } catch (error) {
        next(error);
        return;
      }
      res.status(400).json({ message: "Enter a valid service name." });
      return;
    }
    update.name = name.trim();
  }
  if (description !== undefined) {
    if (!isNonEmptyString(description, 1000)) {
      try {
        await removeUploadedImage(req);
      } catch (error) {
        next(error);
        return;
      }
      res.status(400).json({ message: "Enter a valid service description." });
      return;
    }
    update.description = description.trim();
  }
  if (status !== undefined) {
    if (status !== "Active" && status !== "Inactive") {
      try {
        await removeUploadedImage(req);
      } catch (error) {
        next(error);
        return;
      }
      res.status(400).json({ message: "Invalid service status." });
      return;
    }
    update.status = status;
  }
  try {
    if (!(await validateUploadedImage(req, res))) return;
    if (req.file) update.image = `${serviceImagePathPrefix}${path.basename(req.file.filename)}`;
    const session = await mongoose.startSession();
    try {
      let service: InstanceType<typeof Service> | null = null;
      await session.withTransaction(async () => {
        service = await Service.findByIdAndUpdate(
          serviceId,
          { $set: update },
          { returnDocument: "after", runValidators: true, session },
        );
        if (!service) return;
        const categoryUpdate: Record<string, string> = {};
        if (typeof update.name === "string") {
          categoryUpdate.name = update.name;
          categoryUpdate.heading = `Choose Your ${update.name} Service`;
        }
        if (typeof update.status === "string") categoryUpdate.status = update.status;
        if (Object.keys(categoryUpdate).length) {
          await Category.updateOne({ serviceId: service._id }, { $set: categoryUpdate }, { session });
        }
        if (typeof update.description === "string") {
          await Subcategory.updateOne(
            { categoryId: (await Category.findOne({ serviceId: service._id }).select("_id").session(session))?._id, slug: "general" },
            { $set: { description: update.description } },
            { session },
          );
        }
      });
      if (!service) {
        await removeUploadedImage(req);
        res.status(404).json({ message: "Service not found." });
        return;
      }
      res.json({ service });
    } catch (error) {
      await removeUploadedImage(req);
      throw error;
    } finally {
      await session.endSession();
    }
  } catch (error) {
    next(error);
  }
});

router.delete("/:serviceId", async (req, res, next) => {
  if (!validObjectId(req.params.serviceId, res, "service")) return;
  const session = await mongoose.startSession();
  try {
    let found = false;
    await session.withTransaction(async () => {
      const service = await Service.findById(req.params.serviceId).session(session);
      if (!service) return;
      const bookingCount = await Booking.countDocuments({ serviceId: service._id }).session(session);
      if (bookingCount > 0) {
        throw new ServiceRequestError(
          "This service has booking history and cannot be permanently deleted. Deactivate it to keep its bookings.",
          409,
        );
      }
      const category = await Category.findOne({ serviceId: service._id }).select("_id").session(session);
      if (category) {
        await Subcategory.deleteMany({ categoryId: category._id }).session(session);
        await Category.deleteOne({ _id: category._id }).session(session);
      }
      await Slot.deleteMany({ serviceId: service._id }).session(session);
      await Service.deleteOne({ _id: service._id }).session(session);
      found = true;
    });
    if (!found) {
      res.status(404).json({ message: "Service not found." });
      return;
    }
    res.json({ message: "Service and sub-categories deleted." });
  } catch (error) {
    if (error instanceof ServiceRequestError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    next(error);
  } finally {
    await session.endSession();
  }
});

router.get("/:serviceId/sub-categories", async (req, res, next) => {
  if (!validObjectId(req.params.serviceId, res, "service")) return;
  try {
    const service = await Service.findById(req.params.serviceId).select("_id").lean();
    if (!service) {
      res.status(404).json({ message: "Service not found." });
      return;
    }
    const category = await Category.findOne({ serviceId: service._id }).select("_id").lean();
    if (!category) {
      res.status(404).json({ message: "The service category was not found." });
      return;
    }
    const subcategories = await Subcategory.find({ categoryId: category._id }).sort({ name: 1 }).lean();
    res.json({ categoryId: category._id, subcategories });
  } catch (error) {
    next(error);
  }
});

router.post("/:serviceId/sub-categories", async (req, res, next) => {
  if (!validObjectId(req.params.serviceId, res, "service")) return;
  const { name, description, price } = isRecord(req.body) ? req.body : {};
  if (!isNonEmptyString(name, 100) || !isNonEmptyString(description, 1000) || !isPrice(price)) {
    res.status(400).json({ message: "Provide a sub-category name, description, and valid price." });
    return;
  }
  const session = await mongoose.startSession();
  try {
    let created: InstanceType<typeof Subcategory> | null = null;
    await session.withTransaction(async () => {
      const service = await Service.findOne({ _id: req.params.serviceId, status: "Active" }).session(session);
      if (!service) throw new ServiceRequestError("Choose an existing active main service.", 404);
      const category = await ensureServiceCategory(service, session, false);
      if (category.status !== "Active") {
        category.status = "Active";
        await category.save({ session });
      }
      const slug = subcategorySlug(name.trim(), new mongoose.Types.ObjectId().toString().slice(-8));
      const existing = await Subcategory.find({ categoryId: category._id })
        .select("name slug")
        .session(session)
        .lean();
      if (existing.some((subcategory) =>
        subcategory.slug === slug ||
        subcategory.name.toLocaleLowerCase() === name.trim().toLocaleLowerCase(),
      )) {
        throw new ServiceRequestError("A sub-category with this name already exists.", 409);
      }
      [created] = await Subcategory.create([{
        categoryId: category._id,
        name: name.trim(),
        slug,
        description: description.trim(),
        price,
        includes: [],
        duration: "",
        status: "Active",
      }], { session });
      await refreshStartingPrice(category._id, session);
    });
    res.status(201).json({ subcategory: created });
  } catch (error) {
    if (error instanceof ServiceRequestError) {
      res.status(error.status).json({ message: error.message });
      return;
    }
    next(error);
  } finally {
    await session.endSession();
  }
});

router.patch("/:serviceId/sub-categories/:subcategoryId", async (req, res, next) => {
  if (!validObjectId(req.params.serviceId, res, "service") || !validObjectId(req.params.subcategoryId, res, "sub-category")) return;
  const { name, description, price, status } = isRecord(req.body) ? req.body : {};
  const update: Record<string, string | number> = {};
  if (name !== undefined) {
    if (!isNonEmptyString(name, 100)) { res.status(400).json({ message: "Enter a valid sub-category name." }); return; }
    update.name = name.trim();
  }
  if (description !== undefined) {
    if (!isNonEmptyString(description, 1000)) { res.status(400).json({ message: "Enter a valid sub-category description." }); return; }
    update.description = description.trim();
  }
  if (price !== undefined) {
    if (!isPrice(price)) { res.status(400).json({ message: "Enter a valid sub-category price." }); return; }
    update.price = price;
  }
  if (status !== undefined) {
    if (status !== "Active" && status !== "Inactive") { res.status(400).json({ message: "Invalid sub-category status." }); return; }
    update.status = status;
  }
  if (Object.keys(update).length === 0) {
    res.status(400).json({ message: "Provide at least one sub-category field to update." });
    return;
  }

  const session = await mongoose.startSession();
  try {
    let subcategory: InstanceType<typeof Subcategory> | null = null;
    let conflict = false;
    await session.withTransaction(async () => {
      const category = await Category.findOne({ serviceId: req.params.serviceId }).select("_id").session(session);
      if (!category) return;
      const current = await Subcategory.findOne({
        _id: req.params.subcategoryId,
        categoryId: category._id,
      }).session(session);
      if (!current) return;
      const updatedName = update.name;
      if (typeof updatedName === "string") {
        const slug = subcategorySlug(updatedName, current._id.toString().slice(-8));
        const existing = await Subcategory.find({
          categoryId: category._id,
          _id: { $ne: current._id },
        }).select("name slug").session(session).lean();
        if (existing.some((subcategory) =>
          subcategory.slug === slug ||
          subcategory.name.toLocaleLowerCase() === updatedName.toLocaleLowerCase(),
        )) {
          conflict = true;
          return;
        }
        current.slug = slug;
        current.name = updatedName;
      }
      if (typeof update.description === "string") current.description = update.description;
      if (typeof update.price === "number") current.price = update.price;
      if (update.status === "Active" || update.status === "Inactive") current.status = update.status;
      subcategory = await current.save({ session });
      await refreshStartingPrice(category._id, session);
    });
    if (conflict) {
      res.status(409).json({ message: "A sub-category with this name already exists." });
      return;
    }
    if (!subcategory) {
      res.status(404).json({ message: "Sub-category not found for this main service." });
      return;
    }
    res.json({ subcategory });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
});

router.delete("/:serviceId/sub-categories/:subcategoryId", async (req, res, next) => {
  if (!validObjectId(req.params.serviceId, res, "service") || !validObjectId(req.params.subcategoryId, res, "sub-category")) return;
  const session = await mongoose.startSession();
  try {
    let found = false;
    await session.withTransaction(async () => {
      const category = await Category.findOne({ serviceId: req.params.serviceId }).select("_id").session(session);
      if (!category) return;
      const subcategory = await Subcategory.findOneAndUpdate(
        { _id: req.params.subcategoryId, categoryId: category._id },
        { $set: { status: "Inactive" } },
        { returnDocument: "after", session },
      );
      if (!subcategory) return;
      found = true;
      await refreshStartingPrice(category._id, session);
    });
    if (!found) {
      res.status(404).json({ message: "Sub-category not found for this main service." });
      return;
    }
    res.json({ message: "Sub-category deactivated." });
  } catch (error) {
    next(error);
  } finally {
    await session.endSession();
  }
});

export default router;
