"use client";

import { UserButton, useUser } from "@clerk/nextjs";
import { Mail } from "lucide-react";
import { useState } from "react";

const hideDefaultAvatar = {
  elements: {
    userButtonAvatarBox: { background: "none" },
    userButtonAvatarImage: { visibility: "hidden" },
  },
};

export function WorkspaceAccountMenu({
  showEmailAccess = false,
}: {
  showEmailAccess?: boolean;
}) {
  const { user } = useUser();
  const [failedPhoto, setFailedPhoto] = useState("");
  const email = user?.primaryEmailAddress?.emailAddress;
  const hasProfilePhoto = user?.hasImage;
  const connectedPhotos = hasProfilePhoto
    ? []
    : (user?.externalAccounts.filter(
        (account) =>
          account.verification?.status === "verified" &&
          account.imageUrl?.startsWith("https://"),
      ) ?? []);
  const photo = (
    connectedPhotos.find((account) => account.emailAddress === email) ??
    connectedPhotos[0]
  )?.imageUrl;
  const initial = Array.from(
    user?.firstName?.trim() || email || "U",
  )[0].toUpperCase();

  return (
    <div className="workspace-account-menu">
      <UserButton appearance={hasProfilePhoto ? undefined : hideDefaultAvatar}>
        {showEmailAccess && (
          <UserButton.MenuItems>
            <UserButton.Link
              label="Email access"
              labelIcon={<Mail size={16} />}
              href="/admin/email-access"
            />
          </UserButton.MenuItems>
        )}
      </UserButton>
      {!hasProfilePhoto && (
        <span className="workspace-account-avatar" aria-hidden="true">
          {photo && photo !== failedPhoto ? (
            <img
              src={photo}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setFailedPhoto(photo)}
            />
          ) : (
            initial
          )}
        </span>
      )}
    </div>
  );
}
