import { LoginForm } from "./login-form";

export const metadata = { title: "Masuk — Apotek" };

export default function MasukPage() {
  return (
    <main className="login">
      <h1>Masuk</h1>
      <p>Untuk staf apotek.</p>
      <LoginForm />
    </main>
  );
}
