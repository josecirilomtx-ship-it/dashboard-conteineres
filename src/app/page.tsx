import Dashboard from "@/components/Dashboard";
import LoginScreen from "@/components/LoginScreen";
import { getSession } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getSession();

  if (!session) {
    return <LoginScreen />;
  }

  return <Dashboard user={{ username: session.username, role: session.role }} />;
}
