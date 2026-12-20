import { LoginForm } from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  return <LoginForm justReset={(await searchParams).reset === "1"} />;
}
