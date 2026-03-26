import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Gamepad2, Shield, Megaphone, User, Store, Loader2 } from "lucide-react";

// ── DEV ONLY — cette page est exclue du build de production ──────────────────
// Les credentials sont lus depuis les variables d'environnement Vite (VITE_*),
// jamais hardcodés dans le bundle JS.
// En production, VITE_TEST_* ne sont pas définies → la page affiche une erreur.

if (import.meta.env.PROD) {
  // En production, on lève une erreur au chargement du module
  // ce qui empêche React de rendre le composant et évite
  // d'exposer credentials ou logique de test dans le bundle.
  throw new Error("TestRoles is not available in production.");
}

// Credentials de démo lus depuis .env.local (jamais committés)
// Exemple .env.local :
//   VITE_TEST_ADMIN_EMAIL=admin@adgame.com
//   VITE_TEST_ADMIN_PASS=Admin123!
//   ...
const ACCOUNTS = [
  {
    role: "admin",
    email:    import.meta.env.VITE_TEST_ADMIN_EMAIL    ?? "",
    password: import.meta.env.VITE_TEST_ADMIN_PASS     ?? "",
    label: "Admin", icon: Shield,
    color: "bg-red-50 border-red-300 hover:bg-red-100",
    badge: "bg-red-100 text-red-700",
    target: "/admin",
  },
  {
    role: "advertiser",
    email:    import.meta.env.VITE_TEST_ADVERTISER_EMAIL ?? "",
    password: import.meta.env.VITE_TEST_ADVERTISER_PASS  ?? "",
    label: "Annonceur", icon: Megaphone,
    color: "bg-purple-50 border-purple-300 hover:bg-purple-100",
    badge: "bg-purple-100 text-purple-700",
    target: "/advertiser/dashboard",
  },
  {
    role: "partner",
    email:    import.meta.env.VITE_TEST_PARTNER_EMAIL ?? "",
    password: import.meta.env.VITE_TEST_PARTNER_PASS  ?? "",
    label: "Partenaire", icon: Store,
    color: "bg-green-50 border-green-300 hover:bg-green-100",
    badge: "bg-green-100 text-green-700",
    target: "/dashboard",
  },
  {
    role: "user",
    email:    import.meta.env.VITE_TEST_USER_EMAIL ?? "",
    password: import.meta.env.VITE_TEST_USER_PASS  ?? "",
    label: "Utilisateur", icon: User,
    color: "bg-blue-50 border-blue-300 hover:bg-blue-100",
    badge: "bg-blue-100 text-blue-700",
    target: "/dashboard",
  },
] as const;

export default function TestRoles() {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const login = trpc.auth.login.useMutation({
    onSuccess: (data) => {
      utils.auth.me.invalidate();
      toast.success(`Connecté en tant que ${data.user?.role}`);
      const acc = ACCOUNTS.find(a => a.role === data.user?.role);
      setLocation(acc?.target ?? "/dashboard");
    },
    onError: (e) => toast.error(e.message),
  });

  const missingEnv = ACCOUNTS.some(a => !a.email || !a.password);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-800 p-4">
      <div className="w-full max-w-md space-y-4">
        <div className="text-center">
          <Gamepad2 className="h-10 w-10 text-blue-600 mx-auto mb-2" />
          <h1 className="text-2xl font-bold">Test des rôles</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm">Cliquez pour tester chaque interface</p>
        </div>

        {missingEnv && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
            ⚠️ Variables VITE_TEST_* manquantes dans <code>.env.local</code>.<br />
            Ajoutez-les pour utiliser cette page (voir commentaire dans TestRoles.tsx).
          </div>
        )}

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-gray-600 dark:text-gray-300">Comptes de démo</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {ACCOUNTS.map(acc => {
              const Icon = acc.icon;
              const loading = login.isPending && login.variables?.email === acc.email;
              const disabled = login.isPending || !acc.email || !acc.password;
              return (
                <button
                  key={acc.role}
                  onClick={() => login.mutate({ email: acc.email, password: acc.password })}
                  disabled={disabled}
                  className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-colors text-left ${acc.color} disabled:opacity-50`}
                >
                  <Icon className="h-5 w-5 text-gray-600 dark:text-gray-300 shrink-0" />
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm">{acc.label}</span>
                      <Badge className={`text-xs ${acc.badge}`}>{acc.role}</Badge>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {acc.email || "Non configuré (VITE_TEST_*)"}
                    </p>
                  </div>
                  {loading && <Loader2 className="h-4 w-4 animate-spin shrink-0" />}
                </button>
              );
            })}
          </CardContent>
        </Card>

        <Button variant="outline" className="w-full" onClick={() => setLocation("/login")}>
          ← Page de connexion normale
        </Button>
      </div>
    </div>
  );
}
