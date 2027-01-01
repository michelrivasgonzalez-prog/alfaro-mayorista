import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { LockKeyhole, Mail, Warehouse } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getErrorMessage } from "@/components/common";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) throw redirect({ to: "/" });
  },
  head: () => ({
    meta: [
      { title: "Acceso · AlFaro Mayorista" },
      { name: "description", content: "Accede a tu espacio de gestión comercial." },
      { property: "og:title", content: "Acceso · AlFaro Mayorista" },
      { property: "og:description", content: "Acceso seguro a AlFaro Mayorista." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);

  async function signIn(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error)
        throw new Error("Correo o contraseña incorrectos, o el correo aún no está confirmado.");
      await navigate({ to: "/" });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function signUp(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: window.location.origin },
      });
      if (error) throw new Error(error.message);
      if (!data.session) {
        setConfirmationSent(true);
      } else {
        await navigate({ to: "/" });
      }
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground">
            <Warehouse className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight">AlFaro Mayorista</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Inventario, ventas, deudas y efectivo bajo control.
          </p>
        </div>
        <Card className="shadow-md">
          <CardHeader>
            <CardTitle>{confirmationSent ? "Confirma tu correo" : "Accede a tu negocio"}</CardTitle>
            <CardDescription>
              {confirmationSent
                ? "Te enviamos un enlace de confirmación. Después de confirmarlo, podrás iniciar sesión."
                : "Geuris y Yanitza consultan los mismos datos del negocio en Lovable Cloud."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {confirmationSent ? (
              <Button className="w-full" onClick={() => setConfirmationSent(false)}>
                Volver al acceso
              </Button>
            ) : (
              <Tabs defaultValue="entrar">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="entrar">Iniciar sesión</TabsTrigger>
                  <TabsTrigger value="crear">Crear cuenta</TabsTrigger>
                </TabsList>
                <TabsContent value="entrar">
                  <form onSubmit={signIn} className="mt-4 space-y-4">
                    <AuthFields
                      email={email}
                      setEmail={setEmail}
                      password={password}
                      setPassword={setPassword}
                    />
                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading ? "Comprobando…" : "Entrar"}
                    </Button>
                  </form>
                </TabsContent>
                <TabsContent value="crear">
                  <form onSubmit={signUp} className="mt-4 space-y-4">
                    <AuthFields
                      email={email}
                      setEmail={setEmail}
                      password={password}
                      setPassword={setPassword}
                      creating
                    />
                    <Button type="submit" className="w-full" disabled={loading}>
                      {loading ? "Creando…" : "Crear cuenta"}
                    </Button>
                    <p className="text-xs text-muted-foreground">
                      Solo los correos autorizados de Geuris y Yanitza pueden crear una cuenta. La
                      contraseña debe tener al menos 12 caracteres.
                    </p>
                  </form>
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

function AuthFields({
  email,
  setEmail,
  password,
  setPassword,
  creating = false,
}: {
  email: string;
  setEmail: (value: string) => void;
  password: string;
  setPassword: (value: string) => void;
  creating?: boolean;
}) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="auth-email">Correo electrónico</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            id="auth-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="pl-9"
            required
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="auth-password">Contraseña</Label>
        <div className="relative">
          <LockKeyhole className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            id="auth-password"
            type="password"
            autoComplete={creating ? "new-password" : "current-password"}
            minLength={creating ? 12 : 6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="pl-9"
            required
          />
        </div>
      </div>
    </>
  );
}
