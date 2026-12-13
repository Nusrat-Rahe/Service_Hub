# 🚀 Project Title
**ServiceHub : A Web-Based Multi-Service Booking and Management System**

## 📌 Overview

ServiceHub is a web platform for booking home services like plumbing,electrical work and cleaning. Users can browse services and book appointments online. Admins manage users, services, and bookings. Built with the MERN stack, it provides role-based access for users and admins.
Also Implemented a Chatbot to support Users.

## 👥 Group Details

* **Course Name:** Web Programming Lab and Project
* **Instructor:** Abdul Wadud Shakib

### 🧑‍🤝‍🧑 Team Members

|     Name          |   ID        | 
|  ---------------- |  ---------- |
| Samiha Islam      | 241-115-028 |
| Nusrat Jahan Rahe | 232-115-068 | 


## ✨ Features

**User Features** 

1. Authentication: Customer registration, login, logout, forgot password, and profile management.
2. Service Browsing: Browse service categories, popular services, subcategories, prices, reviews, and available slots.
3. Service Booking: Four-step booking process with date, time, customer information, and booking confirmation.
4. Payment Options: Cash on Delivery, bKash, and Card Payment.
5. Booking Management: View bookings, booking details, cancel bookings, and track payment status.
6. Digital Receipts: View and print booking receipts.
7. Reviews & Ratings: Review completed services.
8. Notifications: Receive and view booking-related notifications.
9. Customer Support: Submit support requests, track status, and view admin replies.
10. Help Center: Access FAQs and help resources.

**Admin Features**

1. Dashboard Overview: Total customers, services, bookings, revenue, average rating, booking charts, popular services, and recent bookings.
2. Customer Management: View customers and manage account status.
3. Admin Management: Create, manage, and remove admin accounts with access control.
4. Service Management: Add, edit, delete services, manage subcategories, upload images, and control service status.
5. Booking Management: View all bookings, update booking status, assign or reassign staff, manage cancellations, and archive bookings.
6. Payment Management: View payment history, update payment status, and manage refunds.
7. Review Management: Approve, hide, delete, and moderate customer reviews and ratings.
8. Notifications & Reports: Receive real-time booking alerts and view monthly/yearly booking reports, revenue insights, and popular service statistics.
9. Customer Support Management: Manage customer support requests and respond to customer queries.

**HubBot AI Chatbot**

HubBot is a floating AI-powered chatbot integrated with Google Gemini.

1. A floating AI-powered chatbot integrated with Google Gemini.
2. Provide information about services.
3. Explain the booking process.
4. Guide customers about service availability.
5. Answer frequently asked questions.
6. Redirect customers to the Support Center.

## 🖼️ Project Preview
<img width="687" height="489" alt="image" src="https://github.com/user-attachments/assets/6161acea-f540-4a30-9c90-dad63280b2ec" />
<img width="698" height="393" alt="image" src="https://github.com/user-attachments/assets/fc016525-ad86-4525-82c7-61df105ff303" />
<img width="886" height="492" alt="image" src="https://github.com/user-attachments/assets/553b18f5-abfc-4c6a-81cb-0f8743f3d449" />
<img width="844" height="491" alt="image" src="https://github.com/user-attachments/assets/b0f467e0-405e-4985-84ce-fe35354debaa" />
<img width="956" height="492" alt="image" src="https://github.com/user-attachments/assets/c6f49f00-44fa-4199-89f6-621cf6da18bf" />
<img width="860" height="487" alt="image" src="https://github.com/user-attachments/assets/1bf1f220-925a-48d3-a09c-04ecdce6a743" />
<img width="817" height="489" alt="image" src="https://github.com/user-attachments/assets/7a95f7ad-3714-4b6b-a9ba-de890b182dc1" />
<img width="959" height="453" alt="image" src="https://github.com/user-attachments/assets/638c1cb3-a236-48ce-87cd-3a0f4776eca6" />
<img width="923" height="494" alt="image" src="https://github.com/user-attachments/assets/70029a6f-e8b4-4a6f-a4ac-7f00cbe72e8b" />
<img width="326" height="426" alt="image" src="https://github.com/user-attachments/assets/bd78fb3a-1569-45cc-9f78-1ced3231bc37" />
<img width="287" height="406" alt="image" src="https://github.com/user-attachments/assets/04088b4e-bfd9-4a97-8fd4-d37247f5fff3" />
<img width="953" height="485" alt="image" src="https://github.com/user-attachments/assets/e12262a5-588b-4ebc-9548-3997042eac20" />
<img width="942" height="449" alt="image" src="https://github.com/user-attachments/assets/2872597b-381e-40ea-a55f-02ecbf5771be" />
<img width="944" height="398" alt="image" src="https://github.com/user-attachments/assets/329bd832-f301-49eb-89c3-31ef4727d7df" />
<img width="1642" height="925" alt="Screenshot 2026-12-12 140442" src="https://github.com/user-attachments/assets/d913cdc9-d3da-4cd0-962f-fe64ba2af35f" />
<img width="1728" height="926" alt="Screenshot 2026-12-12 140135" src="https://github.com/user-attachments/assets/6f2ee383-efa9-4408-97b4-c792e0532aac" />
<img width="1841" height="893" alt="Screenshot 2026-12-12 140647" src="https://github.com/user-attachments/assets/7e6f18a7-5606-4dbd-a02a-f71be5b3540e" />










## 🏗️ Tech Stack

**Frontend:**
Built with Next.js App Router, React, and TypeScript. The interface uses responsive layouts, reusable components, Tailwind CSS, and custom CSS.
Socket.IO supports real-time admin booking alerts.

**Backend:**
Built with Node.js, Express, and TypeScript. REST APIs handle authentication, service catalogs, bookings, payments, reviews, and admin operations. JWTs are stored in HTTP-only cookies, and passwords are hashed with bcrypt. HubBot connects to Google Gemini through the backend.

**Database:**
MongoDB with Mongoose stores users, services, categories, subcategories, slots, bookings, payments, reviews, notifications, and support messages. MongoDB transactions keep booking, payment, and slot updates consistent; transactions require a replica-set deployment.

## ⚙️ Installation & Setup

```bash
# Clone the repository
git clone (https://github.com/Nusrat-Rahe/Service_Hub)

# Navigate to project folder
cd your-repo

# Install dependencies
npm install

# Run the project
npm start


## 🗂️Project Structure

Service_Hub/
├── backend/
│   ├── .env.example
│   ├── .gitignore
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig.json
│   ├── src/
│   │   ├── bookingReservations.ts
│   │   ├── categorySeedData.ts
│   │   ├── chatbotValidation.ts
│   │   ├── realtime.ts
│   │   ├── seedCategories.ts
│   │   ├── seedServices.ts
│   │   ├── server.ts
│   │   ├── middleware/
│   │   │   ├── requireAdmin.ts
│   │   │   └── requireAuth.ts
│   │   ├── models/
│   │   │   ├── AdminBookingNotification.ts
│   │   │   ├── Booking.ts
│   │   │   ├── Category.ts
│   │   │   ├── Notification.ts
│   │   │   ├── Payment.ts
│   │   │   ├── Review.ts
│   │   │   ├── Service.ts
│   │   │   ├── Slot.ts
│   │   │   ├── Subcategory.ts
│   │   │   ├── SupportMessage.ts
│   │   │   └── User.ts
│   │   └── routes/
│   │       ├── admin.ts
│   │       ├── auth.ts
│   │       ├── categories.ts
│   │       ├── chatbot.ts
│   │       ├── reviews.ts
│   │       ├── services.ts
│   │       ├── slots.ts
│   │       ├── support.ts
│   │       └── user.ts
│   └── tests/
│       └── chatbotValidation.test.ts
│
└── frontend/
    ├── .gitignore
    ├── AGENTS.md
    ├── README.md
    ├── eslint.config.mjs
    ├── next.config.mjs
    ├── package.json
    ├── package-lock.json
    ├── tsconfig.json
    ├── public/
    │   ├── file.svg
    │   ├── globe.svg
    │   ├── next.svg
    │   ├── vercel.svg
    │   ├── window.svg
    │   └── images/
    │       ├── hero.jpg
    │       └── services/
    │           ├── ac-repair.jpg
    │           ├── applience repair.jpeg
    │           ├── cleaning.jpg
    │           ├── electrical.jpg
    │           ├── moving & shifting.png
    │           ├── painting.png
    │           ├── pest control.jpg
    │           └── plumbing.jpg
    └── src/
        ├── app/
        │   ├── error.tsx
        │   ├── favicon.ico
        │   ├── globals.css
        │   ├── layout.tsx
        │   ├── not-found.tsx
        │   ├── (public)/
        │   │   ├── ServiceDirectory.tsx
        │   │   ├── layout.tsx
        │   │   ├── page.tsx
        │   │   ├── public.css
        │   │   ├── help-center/
        │   │   │   ├── FaqSection.tsx
        │   │   │   ├── HelpCenterPage.tsx
        │   │   │   └── page.tsx
        │   │   ├── privacy/
        │   │   │   └── page.tsx
        │   │   ├── reviews/
        │   │   │   └── page.tsx
        │   │   ├── services/
        │   │   │   ├── page.tsx
        │   │   │   └── [serviceId]/
        │   │   │       ├── page.tsx
        │   │   │       ├── [serviceType]/
        │   │   │       │   └── page.tsx
        │   │   │       └── book/
        │   │   │           ├── booking-wizard.css
        │   │   │           └── page.tsx
        │   │   └── terms/
        │   │       └── page.tsx
        │   ├── admin/
        │   │   ├── AdminManagementPage.tsx
        │   │   ├── AdminPaymentsManagementPage.tsx
        │   │   ├── AdminShell.tsx
        │   │   ├── DashboardOverview.tsx
        │   │   ├── admin-data.ts
        │   │   ├── admin.css
        │   │   ├── layout.tsx
        │   │   ├── page.tsx
        │   │   ├── accounts/page.tsx
        │   │   ├── bookings/page.tsx
        │   │   ├── categories/page.tsx
        │   │   ├── customers/page.tsx
        │   │   ├── dashboard/page.tsx
        │   │   ├── login/page.tsx
        │   │   ├── notifications/page.tsx
        │   │   ├── payments/page.tsx
        │   │   ├── reports/page.tsx
        │   │   ├── reviews/
        │   │   │   ├── page.tsx
        │   │   │   └── reviews.module.css
        │   │   ├── services/page.tsx
        │   │   └── users/page.tsx
        │   └── user/
        │       ├── layout.tsx
        │       ├── bookings/
        │       │   ├── booking-pages.css
        │       │   ├── layout.tsx
        │       │   ├── page.tsx
        │       │   └── [bookingId]/
        │       │       ├── page.tsx
        │       │       └── payment/page.tsx
        │       ├── dashboard/
        │       │   ├── dashboard.css
        │       │   └── page.tsx
        │       ├── notifications/page.tsx
        │       ├── payments/
        │       │   ├── layout.tsx
        │       │   ├── page.tsx
        │       │   └── [paymentId]/page.tsx
        │       ├── profile/page.tsx
        │       └── reviews/page.tsx
        ├── components/
        │   ├── auth/
        │   │   ├── AuthModal.tsx
        │   │   ├── AuthProvider.tsx
        │   │   ├── LoginForm.tsx
        │   │   ├── PasswordField.tsx
        │   │   └── RegisterForm.tsx
        │   ├── chatbot/
        │   │   ├── HubBot.module.css
        │   │   └── HubBot.tsx
        │   ├── home/
        │   │   ├── HomeCategories.tsx
        │   │   └── HomeSections.tsx
        │   ├── layout/
        │   │   ├── HomeSearch.tsx
        │   │   ├── SiteFooter.tsx
        │   │   └── SiteHeader.tsx
        │   ├── reviews/
        │   │   ├── ReviewCard.tsx
        │   │   ├── ReviewTestimonials.tsx
        │   │   └── reviews.module.css
        │   ├── services/
        │   │   ├── ServiceCategoryPage.tsx
        │   │   └── ServiceTypeDetails.tsx
        │   └── shared/
        │       ├── ComingSoonPage.tsx
        │       └── TakaSign.tsx
        └── lib/
            ├── api.ts
            ├── auth.ts
            ├── dhaka-date.ts
            └── money.ts

