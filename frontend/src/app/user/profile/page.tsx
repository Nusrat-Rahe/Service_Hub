"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { useAuth } from "@/components/auth/AuthProvider";
import { withUserAuth } from "@/components/auth/withUserAuth";
import { getMyProfile, updateMyProfile } from "@/lib/api";
import type { UserProfile } from "@/lib/api";
import "./profile.css";

type ProfileDraft = {
  fullName: string;
  phone: string;
  address: string;
  area: string;
};

const emptyDraft: ProfileDraft = {
  fullName: "",
  phone: "",
  address: "",
  area: "",
};

const bangladeshPhonePattern = /^(?:\+?88)?01[3-9]\d{8}$/;

function draftFromProfile(profile: UserProfile): ProfileDraft {
  return {
    fullName: profile.fullName,
    phone: profile.phone,
    address: profile.address,
    area: profile.area,
  };
}

function UserProfilePage() {
  const router = useRouter();
  const { user, setUser } = useAuth();
  const [savedProfile, setSavedProfile] = useState<UserProfile | null>(null);
  const [draft, setDraft] = useState<ProfileDraft>(emptyDraft);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const isDirty =
    savedProfile !== null &&
    (draft.fullName !== savedProfile.fullName ||
      draft.phone !== savedProfile.phone ||
      draft.address !== savedProfile.address ||
      draft.area !== savedProfile.area);

  useEffect(() => {
    let active = true;
    getMyProfile()
      .then(({ user: profile }) => {
        if (!active) return;
        setSavedProfile(profile);
        setDraft(draftFromProfile(profile));
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load your profile.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [loadAttempt]);

  useEffect(() => {
    if (!isDirty) return;
    function warnBeforeLeaving(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [isDirty]);

  function updateField(field: keyof ProfileDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    setError("");
    setNotice("");
  }

  function cancelChanges() {
    if (!savedProfile) return;
    setDraft(draftFromProfile(savedProfile));
    setError("");
    setNotice("");
  }

  function retryLoadingProfile() {
    setError("");
    setIsLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!savedProfile) return;
    setError("");
    setNotice("");

    const phone = draft.phone.trim().replace(/[\s()-]/g, "");
    if (phone && !bangladeshPhonePattern.test(phone)) {
      setError("Enter a valid Bangladesh phone number.");
      return;
    }

    setIsSaving(true);
    try {
      const { user: updatedProfile } = await updateMyProfile({
        ...draft,
        fullName: draft.fullName.trim(),
        phone,
      });
      setSavedProfile(updatedProfile);
      setDraft(draftFromProfile(updatedProfile));
      if (user) setUser({ ...user, fullName: updatedProfile.fullName });
      router.replace("/");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not update your profile.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="user-profile-page">
      <div className="user-profile-shell">
        <header className="user-profile-heading">
          <span className="user-profile-brand">YOUR SERVICEHUB</span>
          <h1>My Profile</h1>
          <p>Manage your personal information</p>
        </header>

        {isLoading ? (
          <section className="user-profile-loading" aria-live="polite">
            <span className="user-profile-spinner" aria-hidden="true" />
            <p>Loading your profile...</p>
          </section>
        ) : !savedProfile ? (
          <section className="user-profile-load-error" role="alert">
            <p>{error || "Could not load your profile."}</p>
            <button onClick={retryLoadingProfile} type="button">
              Try again
            </button>
          </section>
        ) : (
          <form
            className="user-profile-card"
            onSubmit={(event) => void saveProfile(event)}
          >
            <div className="user-profile-fields">
              <div className="user-profile-fields-heading">
                <h2>Personal information</h2>
                <p>Keep your account details accurate and up to date.</p>
              </div>

              <div className="user-profile-field">
                <label htmlFor="profile-full-name">
                  Full Name <span aria-hidden="true">*</span>
                </label>
                <input
                  autoComplete="name"
                  disabled={isSaving}
                  id="profile-full-name"
                  maxLength={100}
                  onChange={(event) => updateField("fullName", event.target.value)}
                  required
                  value={draft.fullName}
                />
              </div>

              <div className="user-profile-field">
                <label htmlFor="profile-phone">Phone Number</label>
                <input
                  autoComplete="tel"
                  disabled={isSaving}
                  id="profile-phone"
                  inputMode="tel"
                  maxLength={20}
                  onChange={(event) => updateField("phone", event.target.value)}
                  placeholder="01XXXXXXXXX or +8801XXXXXXXXX"
                  type="tel"
                  value={draft.phone}
                />
              </div>

              <div className="user-profile-field">
                <label htmlFor="profile-address">Address</label>
                <input
                  autoComplete="street-address"
                  disabled={isSaving}
                  id="profile-address"
                  maxLength={300}
                  onChange={(event) => updateField("address", event.target.value)}
                  placeholder="House number, road name, and details"
                  value={draft.address}
                />
              </div>

              <div className="user-profile-field">
                <label htmlFor="profile-area">Area</label>
                <input
                  autoComplete="address-level3"
                  disabled={isSaving}
                  id="profile-area"
                  maxLength={100}
                  onChange={(event) => updateField("area", event.target.value)}
                  placeholder="e.g. Zindabazar, Amberkhana"
                  value={draft.area}
                />
              </div>

              {error && (
                <p className="user-profile-feedback is-error" role="alert">
                  {error}
                </p>
              )}
              {notice && (
                <p className="user-profile-feedback" role="status">
                  {notice}
                </p>
              )}

              <div className="user-profile-actions">
                <button
                  className="user-profile-cancel"
                  disabled={isSaving || !isDirty}
                  onClick={cancelChanges}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="button user-profile-save"
                  disabled={isSaving || !isDirty}
                  type="submit"
                >
                  {isSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          </form>
        )}
        <div className="user-profile-home-link-wrap">
          <Link
            className="user-profile-home-link"
            href="/"
            onClick={(event) => {
              if (
                isDirty &&
                !window.confirm("You have unsaved changes. Leave without saving?")
              ) {
                event.preventDefault();
              }
            }}
          >
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}

export default withUserAuth(UserProfilePage);
