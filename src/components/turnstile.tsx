"use client";

import { useEffect, useRef, useState } from "react";

type TurnstileOptions = {
  sitekey: string;
  theme?: "auto" | "light" | "dark";
  callback: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
};

declare global {
  interface Window {
    turnstile?: {
      render: (element: HTMLElement, options: TurnstileOptions) => string;
      reset: (widgetId?: string) => void;
    };
  }
}

/**
 * Cloudflare Turnstile, rendered only when the deployment sets CAPTCHA_SITE_KEY.
 * The token is passed up on solve and cleared when it expires or errors.
 */
export function Turnstile({ onToken }: { onToken: (token: string | null) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const onTokenRef = useRef(onToken);
  const [siteKey, setSiteKey] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    onTokenRef.current = onToken;
  });

  useEffect(() => {
    fetch("/api/session/config")
      .then((response) => response.json())
      .then((body: { captcha_site_key?: string | null }) =>
        setSiteKey(body.captcha_site_key ?? null),
      )
      .catch(() => setSiteKey(null));
  }, []);

  useEffect(() => {
    if (!siteKey) return;
    if (window.turnstile) {
      setLoaded(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    script.onload = () => setLoaded(true);
    document.head.appendChild(script);
  }, [siteKey]);

  useEffect(() => {
    if (!loaded || !siteKey || !container.current || !window.turnstile) return;
    container.current.innerHTML = "";
    window.turnstile.render(container.current, {
      sitekey: siteKey,
      theme: "auto",
      callback: (token: string) => onTokenRef.current(token),
      "expired-callback": () => onTokenRef.current(null),
      "error-callback": () => onTokenRef.current(null),
    });
  }, [loaded, siteKey]);

  if (!siteKey) return null;
  return <div ref={container} className="flex justify-center" />;
}
