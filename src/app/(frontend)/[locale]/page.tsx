import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { headers as getHeaders } from "next/headers.js";
import { notFound } from "next/navigation";
import { getPayload } from "payload";
import React from "react";

import config from "@/payload.config";
import { routing } from "@/i18n/routing";

export default async function HomePage(props: { params: Promise<{ locale: string }> }) {
  const { locale } = await props.params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  setRequestLocale(locale);

  const headers = await getHeaders();
  const payloadConfig = await config;
  const payload = await getPayload({ config: payloadConfig });
  const { user } = await payload.auth({ headers });

  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center gap-6 p-6">
      {!user && <h1 className="text-4xl font-bold">Welcome to your new project.</h1>}
      {user && <h1 className="text-4xl font-bold">Welcome back, {user.email}</h1>}
      <a
        className="text-accent focus-visible:outline-accent underline focus-visible:outline-2"
        href={payloadConfig.routes.admin}
      >
        Go to admin panel
      </a>
    </div>
  );
}
