async function getCsrfToken(): Promise<string> {
  const res = await fetch("/api/auth/csrf");
  const data = await res.json();
  return data.csrfToken;
}

/** NextAuth answers with redirects, so this leaves the page like a plain form would. */
async function submitToNextAuth(action: string, values: Record<string, string>) {
  const csrfToken = await getCsrfToken();
  const form = document.createElement("form");
  form.method = "POST";
  form.action = action;
  for (const [name, value] of Object.entries({ csrfToken, ...values, callbackUrl: "/lobby" })) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

export function submitCredentials(email: string, password: string) {
  return submitToNextAuth("/api/auth/callback/credentials", { email, password });
}

export function submitGoogle() {
  return submitToNextAuth("/api/auth/signin/google", {});
}
