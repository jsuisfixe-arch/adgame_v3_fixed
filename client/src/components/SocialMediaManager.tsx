import { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Loader2, Eye, EyeOff, CheckCircle2, XCircle, AlertCircle,
  Copy, Save, Zap, RefreshCw, Plus, Trash2, Globe, Bot,
  MessageCircle, BarChart3, Calendar, Settings, Sparkles, Send,
} from "lucide-react";

// ── Icônes SVG custom ──────────────────────────────────────────────────────
const WhatsAppIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
  </svg>
);
const TikTokIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.34 6.34 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.18 8.18 0 004.78 1.52V6.76a4.85 4.85 0 01-1.01-.07z"/>
  </svg>
);

// ── Types ──────────────────────────────────────────────────────────────────
type Network = "facebook" | "instagram" | "tiktok" | "linkedin" | "whatsapp";
interface FAQItem { question: string; answer: string; }
interface KeyField { id: string; label: string; icon: React.ReactNode; placeholder: string; helpText: string; docsUrl: string; group: "openai" | "whatsapp" | "facebook" | "tiktok"; }

// ── Définition des champs BYOK ─────────────────────────────────────────────
const KEY_FIELDS: KeyField[] = [
  {
    id: "openaiKey", label: "OpenAI API Key", icon: <Bot className="w-4 h-4" />,
    placeholder: "sk-proj-...",
    helpText: "Génération de contenu IA et images DALL-E. Obtenez votre clé sur platform.openai.com/api-keys",
    docsUrl: "https://platform.openai.com/api-keys",
    group: "openai",
  },
  {
    id: "wabaPhoneNumberId", label: "WABA Phone Number ID", icon: <WhatsAppIcon className="w-4 h-4" />,
    placeholder: "108xxxxxxxx",
    helpText: "ID du numéro WhatsApp Business. Dashboard Meta → WhatsApp → Numéros de téléphone.",
    docsUrl: "https://developers.facebook.com/docs/whatsapp/business-management-api",
    group: "whatsapp",
  },
  {
    id: "wabaAccessToken", label: "WhatsApp Access Token", icon: <WhatsAppIcon className="w-4 h-4" />,
    placeholder: "EAAG...",
    helpText: "Token d'accès permanent Meta pour WhatsApp Business API.",
    docsUrl: "https://developers.facebook.com/docs/whatsapp",
    group: "whatsapp",
  },
  {
    id: "whatsappVerifyToken", label: "Webhook Verify Token", icon: <WhatsAppIcon className="w-4 h-4" />,
    placeholder: "mon_token_secret",
    helpText: "Token de vérification pour le webhook WhatsApp (vous le choisissez librement).",
    docsUrl: "https://developers.facebook.com/docs/graph-api/webhooks",
    group: "whatsapp",
  },
  {
    id: "facebookPageToken", label: "Facebook Page Token", icon: <span className="text-blue-500 font-bold text-sm">f</span>,
    placeholder: "EAAG...",
    helpText: "Token d'accès de votre Page Facebook. Requis pour Messenger et publications FB/Instagram.",
    docsUrl: "https://developers.facebook.com/docs/facebook-login/guides/access-tokens",
    group: "facebook",
  },
  {
    id: "facebookPageId", label: "Facebook Page ID", icon: <span className="text-blue-500 font-bold text-sm">f</span>,
    placeholder: "17841xxxxxxxxx",
    helpText: "ID de votre Page Facebook. Trouvez-le dans Paramètres de la page → À propos.",
    docsUrl: "https://www.facebook.com/help/1503421039731588",
    group: "facebook",
  },
  {
    id: "instagramAccountId", label: "Instagram Account ID", icon: <span className="text-pink-500 font-bold text-sm">ig</span>,
    placeholder: "17841xxxxxxxxx",
    helpText: "ID de votre compte Instagram Business lié à votre Page Facebook. Meta Business Suite → Instagram.",
    docsUrl: "https://developers.facebook.com/docs/instagram-api",
    group: "facebook",
  },
  {
    id: "tiktokAccessToken", label: "TikTok Access Token", icon: <TikTokIcon className="w-4 h-4" />,
    placeholder: "act.xxx...",
    helpText: "Token d'accès TikTok for Business. Créez une app sur developers.tiktok.com et autorisez video.upload et comment.list.",
    docsUrl: "https://developers.tiktok.com/doc/tiktok-api-v2-introduction",
    group: "tiktok",
  },
  {
    id: "tiktokOpenId", label: "TikTok Open ID", icon: <TikTokIcon className="w-4 h-4" />,
    placeholder: "Votre TikTok open_id",
    helpText: "Votre identifiant unique TikTok, retourné lors de l'authentification OAuth.",
    docsUrl: "https://developers.tiktok.com/doc/tiktok-api-v2-introduction",
    group: "tiktok",
  },
];

const GROUP_LABELS: Record<string, { label: string; color: string; desc: string }> = {
  openai: { label: "🤖 OpenAI", color: "border-purple-200 bg-purple-50 dark:bg-purple-950/20", desc: "Génération de contenu et images DALL-E" },
  whatsapp: { label: "💬 WhatsApp Business", color: "border-green-200 bg-green-50 dark:bg-green-950/20", desc: "Réponse automatique WhatsApp 24/7" },
  facebook: { label: "📘 Facebook + Instagram", color: "border-blue-200 bg-blue-50 dark:bg-blue-950/20", desc: "Messenger, publications FB/IG, commentaires Instagram" },
  tiktok: { label: "🎵 TikTok for Business", color: "border-red-200 bg-red-50 dark:bg-red-950/20", desc: "Publications et réponses aux commentaires TikTok" },
};

const NETWORKS: { value: Network; label: string; emoji: string }[] = [
  { value: "facebook", label: "Facebook", emoji: "📘" },
  { value: "instagram", label: "Instagram", emoji: "📸" },
  { value: "tiktok", label: "TikTok", emoji: "🎵" },
  { value: "linkedin", label: "LinkedIn", emoji: "💼" },
  { value: "whatsapp", label: "WhatsApp", emoji: "💬" },
];

// ── Composant principal ────────────────────────────────────────────────────
export function SocialMediaManager() {
  const [activeTab, setActiveTab] = useState("keys");
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [keyValues, setKeyValues] = useState<Record<string, string>>({});
  const [isValidating, setIsValidating] = useState(false);
  const [isSavingKeys, setIsSavingKeys] = useState(false);

  // Génération
  const [genNetwork, setGenNetwork] = useState<Network>("facebook");
  const [genTone, setGenTone] = useState("promotional");
  const [genSubject, setGenSubject] = useState("");
  const [genContent, setGenContent] = useState("");
  const [genHashtags, setGenHashtags] = useState<string[]>([]);
  const [genImageUrl, setGenImageUrl] = useState("");

  // Marque IA
  const [brandForm, setBrandForm] = useState({
    brandName: "", aiRole: "assistant virtuel", aiMission: "", tone: "friendly", language: "auto",
    phoneNumber: "", email: "", address: "", businessHours: "", escalationMessage: "",
    websiteUrl: "", scrapedContent: "", customPricing: "", customInstructions: "",
    whatsappEnabled: false, messengerEnabled: false,
    instagramDmEnabled: false, instagramCmtEnabled: false, tiktokCmtEnabled: false,
    faqItems: [] as FAQItem[],
  });

  // Preview
  const [previewChannel, setPreviewChannel] = useState<Network>("whatsapp");
  const [previewMsg, setPreviewMsg] = useState("Bonjour, quels sont vos tarifs ?");
  const [previewResult, setPreviewResult] = useState<{ prompt: string; sampleReply: string } | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);

  // ── tRPC ──────────────────────────────────────────────────────────────────
  const { data: byokStatus, refetch: refetchKeys } = trpc.socialAddon.getBYOKStatus.useQuery();
  const { data: brandConfig, refetch: refetchBrand } = trpc.socialAddon.getBrandConfig.useQuery();
  const { data: analytics } = trpc.socialAddon.getAnalytics.useQuery({ period: "30d" });
  const { data: postsData, refetch: refetchPosts } = trpc.socialAddon.listPosts.useQuery({ page: 1, limit: 20 });

  const saveKeysMutation = trpc.socialAddon.saveBYOKKeys.useMutation({
    onSuccess: () => { toast.success("Clés sauvegardées ✓"); setIsSavingKeys(false); refetchKeys(); },
    onError: (e) => { toast.error(e.message); setIsSavingKeys(false); },
  });

  const validateMutation = trpc.socialAddon.validateKeys.useMutation({
    onSuccess: () => { toast.success("Validation terminée"); setIsValidating(false); refetchKeys(); },
    onError: (e) => { toast.error(e.message); setIsValidating(false); },
  });

  const deleteKeyMutation = trpc.socialAddon.deleteBYOKKey.useMutation({
    onSuccess: () => { toast.success("Clé supprimée"); refetchKeys(); },
    onError: (e) => toast.error(e.message),
  });

  const saveBrandMutation = trpc.socialAddon.saveBrandConfig.useMutation({
    onSuccess: () => { toast.success("Configuration IA sauvegardée ✓"); refetchBrand(); },
    onError: (e) => toast.error(e.message),
  });

  const scrapeWebsiteMutation = trpc.socialAddon.scrapeWebsite.useMutation({
    onSuccess: (d) => { setBrandForm((f) => ({ ...f, scrapedContent: d.content })); toast.success("Site analysé ✓"); },
    onError: (e) => toast.error(`Scraping échoué: ${e.message}`),
  });

  const generateMutation = trpc.socialAddon.generateContent.useMutation({
    onSuccess: (d) => { setGenContent(d.content); setGenHashtags(d.hashtags); toast.success(d.usedAI ? "Généré avec IA ✓" : "Généré (template)"); },
    onError: (e) => toast.error(e.message),
  });

  const generateImageMutation = trpc.socialAddon.generateImage.useMutation({
    onSuccess: (d) => { setGenImageUrl(d.imageUrl); toast.success("Image générée ✓"); },
    onError: (e) => toast.error(e.message),
  });

  const schedulePostMutation = trpc.socialAddon.schedulePost.useMutation({
    onSuccess: () => { toast.success("Post créé ✓"); setGenContent(""); setGenImageUrl(""); refetchPosts(); },
    onError: (e) => toast.error(e.message),
  });

  const publishPostMutation = trpc.socialAddon.publishPost.useMutation({
    onSuccess: (d) => { toast.success(d.simulated ? "Publié (simulation) ✓" : "Publié ✓"); refetchPosts(); },
    onError: (e) => toast.error(e.message),
  });

  const deletePostMutation = trpc.socialAddon.deletePost.useMutation({
    onSuccess: () => { toast.success("Post supprimé"); refetchPosts(); },
    onError: (e) => toast.error(e.message),
  });

  const previewMutation = trpc.socialAddon.previewPrompt.useMutation({
    onSuccess: (d) => setPreviewResult(d),
    onError: (e) => toast.error(e.message),
  });

  // Sync brand config
  useEffect(() => {
    if (brandConfig) setBrandForm((f) => ({ ...f, ...brandConfig, faqItems: (brandConfig.faqItems as FAQItem[]) ?? [] }));
  }, [brandConfig]);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const handleSaveKeys = () => {
    const toSave: Record<string, string> = {};
    Object.entries(keyValues).forEach(([k, v]) => { if (v.trim()) toSave[k] = v.trim(); });
    if (Object.keys(toSave).length === 0) { toast.error("Aucune clé à sauvegarder"); return; }
    setIsSavingKeys(true);
    saveKeysMutation.mutate(toSave);
  };

  const handleValidate = () => {
    setIsValidating(true);
    validateMutation.mutate();
  };

  const handleSaveBrand = () => {
    const { faqItems, ...rest } = brandForm;
    saveBrandMutation.mutate({ ...rest, faqItems });
  };

  const handleSavePost = (publish = false) => {
    if (!genContent.trim()) { toast.error("Générez du contenu d'abord"); return; }
    if (publish) {
      schedulePostMutation.mutate({ content: genContent, network: genNetwork, hashtags: genHashtags, imageUrl: genImageUrl || undefined });
    } else {
      schedulePostMutation.mutate({ content: genContent, network: genNetwork, hashtags: genHashtags, imageUrl: genImageUrl || undefined });
    }
  };

  // ── Helper : statut d'une clé ─────────────────────────────────────────────
  type StatusEntry = { isSet: boolean; isValid: boolean | null };
  const getKeyGroupStatus = (group: string): StatusEntry => {
    if (!byokStatus) return { isSet: false, isValid: null };
    const map: Record<string, StatusEntry> = {
      openai: byokStatus.openai,
      whatsapp: byokStatus.whatsapp,
      facebook: byokStatus.facebook,
      tiktok: byokStatus.tiktok,
    };
    return map[group] ?? { isSet: false, isValid: null };
  };

  const StatusIcon = ({ isSet, isValid }: StatusEntry) => {
    if (!isSet) return <AlertCircle className="w-4 h-4 text-slate-400" />;
    if (isValid === null) return <AlertCircle className="w-4 h-4 text-amber-400" />;
    return isValid
      ? <CheckCircle2 className="w-4 h-4 text-green-500" />
      : <XCircle className="w-4 h-4 text-red-500" />;
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid grid-cols-3 md:grid-cols-6 w-full">
          <TabsTrigger value="keys" className="gap-1.5 text-xs"><Settings className="w-3.5 h-3.5" />Clés API</TabsTrigger>
          <TabsTrigger value="brand" className="gap-1.5 text-xs"><Bot className="w-3.5 h-3.5" />IA & Marque</TabsTrigger>
          <TabsTrigger value="channels" className="gap-1.5 text-xs"><MessageCircle className="w-3.5 h-3.5" />Canaux</TabsTrigger>
          <TabsTrigger value="generate" className="gap-1.5 text-xs"><Sparkles className="w-3.5 h-3.5" />Générer</TabsTrigger>
          <TabsTrigger value="posts" className="gap-1.5 text-xs"><Calendar className="w-3.5 h-3.5" />Posts</TabsTrigger>
          <TabsTrigger value="analytics" className="gap-1.5 text-xs"><BarChart3 className="w-3.5 h-3.5" />Analytics</TabsTrigger>
        </TabsList>

        {/* ── ONGLET 1 : CLÉS API BYOK ──────────────────────────────── */}
        <TabsContent value="keys" className="space-y-4 pt-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-base">Vos clés API (BYOK)</h2>
              <p className="text-sm text-muted-foreground">Chiffrées AES-256 • Jamais partagées • Utilisées uniquement par votre compte</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={handleValidate} disabled={isValidating} className="gap-1.5">
                {isValidating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                Tester toutes
              </Button>
              <Button size="sm" onClick={handleSaveKeys} disabled={isSavingKeys} className="gap-1.5">
                {isSavingKeys ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                Sauvegarder
              </Button>
            </div>
          </div>

          {byokStatus?.lastChecked && (
            <p className="text-xs text-muted-foreground">Dernière vérification : {new Date(byokStatus.lastChecked).toLocaleString()}</p>
          )}

          {/* Groupes de clés */}
          {Object.entries(GROUP_LABELS).map(([group, meta]) => {
            const groupFields = KEY_FIELDS.filter((f) => f.group === group);
            const status = getKeyGroupStatus(group);
            return (
              <Card key={group} className={`border ${meta.color}`}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      {meta.label}
                      <StatusIcon {...status} />
                      {status.isSet && (
                        <Badge variant="outline" className={`text-xs ${status.isValid ? "text-green-600 border-green-300" : status.isValid === false ? "text-red-600 border-red-300" : "text-amber-600 border-amber-300"}`}>
                          {status.isValid ? "Valide" : status.isValid === false ? "Invalide" : "Non testé"}
                        </Badge>
                      )}
                    </CardTitle>
                    <span className="text-xs text-muted-foreground">{meta.desc}</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {groupFields.map((field) => {
                    const byokKey = field.id as keyof typeof byokStatus;
                    const savedStatus = byokStatus?.[byokKey] as StatusEntry | undefined;
                    const isSaved = savedStatus?.isSet;
                    const maskedVal = savedStatus && typeof savedStatus === "object" && "maskedValue" in savedStatus
                      ? (savedStatus as { maskedValue?: string }).maskedValue
                      : undefined;

                    return (
                      <div key={field.id} className="space-y-1.5">
                        <Label className="text-xs font-medium flex items-center gap-1.5">
                          {field.icon}
                          {field.label}
                          {isSaved && <Badge className="text-[10px] py-0 px-1.5 bg-green-100 text-green-700 border border-green-200">Sauvegardé</Badge>}
                        </Label>
                        <div className="flex gap-2">
                          <Input
                            type={showKeys[field.id] ? "text" : "password"}
                            placeholder={isSaved && maskedVal ? maskedVal : field.placeholder}
                            value={keyValues[field.id] ?? ""}
                            onChange={(e) => setKeyValues((v) => ({ ...v, [field.id]: e.target.value }))}
                            className="flex-1 text-sm font-mono"
                          />
                          <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0"
                            onClick={() => setShowKeys((s) => ({ ...s, [field.id]: !s[field.id] }))}>
                            {showKeys[field.id] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </Button>
                          {isSaved && (
                            <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0 text-red-500 hover:text-red-700"
                              onClick={() => {
                                const keyMap: Record<string, string> = {
                                  openaiKey: "openaiKey", wabaAccessToken: "wabaAccessToken",
                                  facebookPageToken: "facebookPageToken", tiktokAccessToken: "tiktokAccessToken"
                                };
                                if (keyMap[field.id]) deleteKeyMutation.mutate({ key: keyMap[field.id] as "openaiKey" | "wabaAccessToken" | "facebookPageToken" | "tiktokAccessToken" });
                              }}>
                              <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                          )}
                        </div>
                        <p className="text-[11px] text-muted-foreground">{field.helpText}{" "}
                          <a href={field.docsUrl} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">Docs →</a>
                        </p>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            );
          })}

          {/* Webhooks info */}
          <Card className="border border-amber-200 bg-amber-50/50 dark:bg-amber-950/20">
            <CardContent className="pt-4 space-y-1">
              <p className="text-sm font-medium text-amber-800 dark:text-amber-300">📡 Configurez ces webhooks dans vos dashboards API</p>
              {[
                ["Meta (Messenger + Instagram)", "/api/webhook/meta"],
                ["WhatsApp Business", "/api/webhook/whatsapp"],
                ["TikTok commentaires", "/api/webhook/tiktok"],
                ["Twilio WhatsApp (fallback)", "/api/webhook/whatsapp/twilio"],
              ].map(([label, path]) => (
                <div key={path} className="flex items-center gap-2">
                  <span className="text-xs text-amber-700 dark:text-amber-400 w-44 shrink-0">{label}</span>
                  <code className="text-xs bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 rounded font-mono flex-1">{window.location.origin}{path}</code>
                  <Button variant="ghost" size="icon" className="h-6 w-6"
                    onClick={() => { navigator.clipboard.writeText(`${window.location.origin}${path}`); toast.success("Copié !"); }}>
                    <Copy className="w-3 h-3" />
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── ONGLET 2 : IA & MARQUE ────────────────────────────────── */}
        <TabsContent value="brand" className="space-y-4 pt-3">
          <Card>
            <CardHeader><CardTitle className="text-sm">Personnalité de l'assistant IA</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label className="text-xs">Nom de la marque</Label>
                  <Input placeholder="Ex: Salon Élite Tunis" value={brandForm.brandName} onChange={(e) => setBrandForm((f) => ({ ...f, brandName: e.target.value }))} /></div>
                <div className="space-y-1"><Label className="text-xs">Rôle de l'IA</Label>
                  <Input placeholder="Ex: assistante commerciale" value={brandForm.aiRole} onChange={(e) => setBrandForm((f) => ({ ...f, aiRole: e.target.value }))} /></div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Mission de l'IA <span className="text-muted-foreground">(prompt personnalisé)</span></Label>
                <Textarea rows={4} placeholder="Ex: Tu es l'assistante du Salon Élite Tunis. Tu renseignes les clients sur nos services (coupe, coloration, soin), nos tarifs et tu prends les rendez-vous. Si quelqu'un veut un devis, tu prends son numéro et tu passes le relais à notre équipe. Ne jamais parler de concurrents." value={brandForm.aiMission} onChange={(e) => setBrandForm((f) => ({ ...f, aiMission: e.target.value }))} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label className="text-xs">Ton</Label>
                  <Select value={brandForm.tone} onValueChange={(v) => setBrandForm((f) => ({ ...f, tone: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="friendly">Chaleureux et accessible</SelectItem>
                      <SelectItem value="formal">Professionnel et formel</SelectItem>
                      <SelectItem value="dynamic">Dynamique et enthousiaste</SelectItem>
                      <SelectItem value="luxury">Élégant et haut de gamme</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1"><Label className="text-xs">Langue</Label>
                  <Select value={brandForm.language} onValueChange={(v) => setBrandForm((f) => ({ ...f, language: v }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto-détection (recommandé)</SelectItem>
                      <SelectItem value="fr">Français</SelectItem>
                      <SelectItem value="ar">Arabe</SelectItem>
                      <SelectItem value="dar">Darija marocain</SelectItem>
                      <SelectItem value="tun">Tunisien</SelectItem>
                      <SelectItem value="alg">Algérien</SelectItem>
                      <SelectItem value="en">Anglais</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle className="text-sm">Coordonnées & Horaires</CardTitle><CardDescription className="text-xs">Intégrées automatiquement dans les réponses IA</CardDescription></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1"><Label className="text-xs">Téléphone</Label><Input placeholder="+216 XX XXX XXX" value={brandForm.phoneNumber} onChange={(e) => setBrandForm((f) => ({ ...f, phoneNumber: e.target.value }))} /></div>
                <div className="space-y-1"><Label className="text-xs">Email</Label><Input placeholder="contact@marque.tn" value={brandForm.email} onChange={(e) => setBrandForm((f) => ({ ...f, email: e.target.value }))} /></div>
              </div>
              <div className="space-y-1"><Label className="text-xs">Adresse</Label><Input placeholder="Avenue X, Tunis 1002" value={brandForm.address} onChange={(e) => setBrandForm((f) => ({ ...f, address: e.target.value }))} /></div>
              <div className="space-y-1"><Label className="text-xs">Horaires</Label><Input placeholder="Lun-Sam 9h-19h, Dim fermé" value={brandForm.businessHours} onChange={(e) => setBrandForm((f) => ({ ...f, businessHours: e.target.value }))} /></div>
              <div className="space-y-1"><Label className="text-xs">Message si l'IA ne sait pas répondre</Label><Input placeholder="Je transmets votre demande à notre équipe qui vous rappellera." value={brandForm.escalationMessage} onChange={(e) => setBrandForm((f) => ({ ...f, escalationMessage: e.target.value }))} /></div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <div><CardTitle className="text-sm">Contenu du site web</CardTitle><CardDescription className="text-xs">L'IA lira cette page pour comprendre vos produits et tarifs</CardDescription></div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input placeholder="https://votre-site.tn" value={brandForm.websiteUrl} onChange={(e) => setBrandForm((f) => ({ ...f, websiteUrl: e.target.value }))} className="flex-1" />
                <Button variant="outline" size="sm" onClick={() => brandForm.websiteUrl && scrapeWebsiteMutation.mutate({ url: brandForm.websiteUrl })} disabled={scrapeWebsiteMutation.isPending} className="gap-1.5 shrink-0">
                  {scrapeWebsiteMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
                  Analyser
                </Button>
              </div>
              {brandForm.scrapedContent && (
                <Textarea rows={5} value={brandForm.scrapedContent} onChange={(e) => setBrandForm((f) => ({ ...f, scrapedContent: e.target.value }))} className="text-xs font-mono" />
              )}
              <div className="space-y-1"><Label className="text-xs">Tarifs & Infos complémentaires</Label>
                <Textarea rows={3} placeholder="Ex: Coupe femme 35 DT, coloration 80 DT. Livraison gratuite dès 50 DT. Devis sur demande pour commandes pro." value={brandForm.customPricing} onChange={(e) => setBrandForm((f) => ({ ...f, customPricing: e.target.value }))} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle className="text-sm">FAQ</CardTitle>
                <Button size="sm" variant="outline" onClick={() => setBrandForm((f) => ({ ...f, faqItems: [...f.faqItems, { question: "", answer: "" }] }))} className="gap-1 h-7 text-xs"><Plus className="w-3 h-3" />Ajouter</Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {brandForm.faqItems.length === 0 && <p className="text-xs text-muted-foreground text-center py-3">Aucune FAQ. Ajoutez des Q&R courantes.</p>}
              {brandForm.faqItems.map((item, i) => (
                <div key={i} className="flex gap-2 items-start">
                  <div className="flex-1 space-y-1">
                    <Input className="text-xs" placeholder="Question client" value={item.question} onChange={(e) => { const f = [...brandForm.faqItems]; f[i] = { ...f[i], question: e.target.value }; setBrandForm((b) => ({ ...b, faqItems: f })); }} />
                    <Textarea className="text-xs" rows={2} placeholder="Réponse IA" value={item.answer} onChange={(e) => { const f = [...brandForm.faqItems]; f[i] = { ...f[i], answer: e.target.value }; setBrandForm((b) => ({ ...b, faqItems: f })); }} />
                  </div>
                  <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500 shrink-0 mt-1" onClick={() => setBrandForm((f) => ({ ...f, faqItems: f.faqItems.filter((_, idx) => idx !== i) }))}><Trash2 className="w-3 h-3" /></Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="space-y-1"><Label className="text-xs">Instructions spéciales</Label>
            <Textarea rows={3} placeholder="Ex: Toujours demander le numéro de commande avant de traiter une réclamation. Proposer systématiquement notre offre du mois." value={brandForm.customInstructions} onChange={(e) => setBrandForm((f) => ({ ...f, customInstructions: e.target.value }))} />
          </div>

          <div className="flex gap-2">
            <Button onClick={handleSaveBrand} disabled={saveBrandMutation.isPending} className="flex-1 gap-2">
              {saveBrandMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}Sauvegarder la config IA
            </Button>
            <Button variant="outline" onClick={() => setActiveTab("preview")} className="gap-2"><Eye className="w-4 h-4" />Prévisualiser</Button>
          </div>

          {/* Prévisualisation inline */}
          <Card className="border-dashed">
            <CardHeader><CardTitle className="text-sm flex items-center gap-2"><Eye className="w-4 h-4" />Test de réponse IA</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Select value={previewChannel} onValueChange={(v) => setPreviewChannel(v as Network)}>
                  <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>{NETWORKS.map((n) => <SelectItem key={n.value} value={n.value} className="text-xs">{n.emoji} {n.label}</SelectItem>)}</SelectContent>
                </Select>
                <Input className="text-xs" placeholder="Message de test..." value={previewMsg} onChange={(e) => setPreviewMsg(e.target.value)} />
              </div>
              <Button size="sm" onClick={() => previewMutation.mutate({ channel: previewChannel, testMessage: previewMsg })} disabled={previewMutation.isPending} className="w-full gap-2">
                {previewMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}Générer l'aperçu
              </Button>
              {previewResult && (
                <div className="space-y-2">
                  <div className="p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200">
                    <p className="text-xs font-medium text-green-700 mb-1">Réponse IA :</p>
                    <p className="text-sm whitespace-pre-wrap">{previewResult.sampleReply}</p>
                  </div>
                  <Button variant="ghost" size="sm" className="text-xs gap-1" onClick={() => setShowPrompt(!showPrompt)}>
                    {showPrompt ? "Masquer" : "Voir"} le prompt système
                  </Button>
                  {showPrompt && <pre className="text-xs font-mono bg-muted p-3 rounded-lg overflow-auto max-h-60 whitespace-pre-wrap">{previewResult.prompt}</pre>}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── ONGLET 3 : CANAUX AUTO-REPLY ─────────────────────────── */}
        <TabsContent value="channels" className="space-y-3 pt-3">
          <p className="text-sm text-muted-foreground">Activez la réponse automatique IA pour chaque canal. Les tokens doivent être configurés dans l'onglet <strong>Clés API</strong>.</p>

          {[
            { key: "whatsappEnabled" as const, label: "WhatsApp Business", icon: <WhatsAppIcon className="w-5 h-5 text-green-500" />, desc: "Répond automatiquement à tous les messages WhatsApp entrants", req: "wabaAccessToken" },
            { key: "messengerEnabled" as const, label: "Facebook Messenger", icon: <span className="text-blue-500 font-bold text-lg">f</span>, desc: "Répond aux messages privés sur votre Page Facebook", req: "facebookPageToken" },
            { key: "instagramDmEnabled" as const, label: "Instagram DM", icon: <span className="text-pink-500 font-bold text-sm">ig</span>, desc: "Répond aux messages directs Instagram", req: "facebookPageToken" },
            { key: "instagramCmtEnabled" as const, label: "Commentaires Instagram", icon: <span className="text-purple-500 font-bold text-sm">ig</span>, desc: "Répond aux commentaires publics (1 phrase max)", req: "facebookPageToken" },
            { key: "tiktokCmtEnabled" as const, label: "Commentaires TikTok", icon: <TikTokIcon className="w-5 h-5" />, desc: "Répond aux commentaires de vos vidéos TikTok (≤150 chars)", req: "tiktokAccessToken" },
          ].map((ch) => {
            const reqStatus = byokStatus?.[ch.req as keyof typeof byokStatus] as StatusEntry | undefined;
            const hasKey = reqStatus?.isSet ?? false;
            return (
              <Card key={ch.key} className={`transition-opacity ${!hasKey ? "opacity-60" : ""}`}>
                <div className="flex items-center gap-4 p-4">
                  <div className="w-10 h-10 rounded-lg bg-muted flex items-center justify-center shrink-0">{ch.icon}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm flex items-center gap-2">{ch.label}
                      {!hasKey && <Badge variant="outline" className="text-[10px] text-amber-600 border-amber-300">Token requis</Badge>}
                      {brandForm[ch.key] && <Badge className="text-[10px] bg-green-100 text-green-700 border-green-200 border">Actif</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">{ch.desc}</p>
                  </div>
                  <Switch
                    checked={brandForm[ch.key]}
                    disabled={!hasKey}
                    onCheckedChange={(v) => {
                      const updated = { ...brandForm, [ch.key]: v };
                      setBrandForm(updated);
                      const { faqItems, ...rest } = updated;
                      saveBrandMutation.mutate({ ...rest, faqItems });
                    }}
                  />
                </div>
              </Card>
            );
          })}
        </TabsContent>

        {/* ── ONGLET 4 : GÉNÉRER ───────────────────────────────────── */}
        <TabsContent value="generate" className="space-y-4 pt-3">
          <Card>
            <CardHeader><CardTitle className="text-sm">Générer du contenu IA</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1 col-span-1">
                  <Label className="text-xs">Réseau</Label>
                  <Select value={genNetwork} onValueChange={(v) => setGenNetwork(v as Network)}>
                    <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>{NETWORKS.map((n) => <SelectItem key={n.value} value={n.value} className="text-xs">{n.emoji} {n.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-1 col-span-1">
                  <Label className="text-xs">Ton</Label>
                  <Select value={genTone} onValueChange={setGenTone}>
                    <SelectTrigger className="text-xs"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="promotional">🔥 Promotionnel</SelectItem>
                      <SelectItem value="informative">ℹ️ Informatif</SelectItem>
                      <SelectItem value="entertaining">😄 Divertissant</SelectItem>
                      <SelectItem value="urgent">⚡ Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1 col-span-1">
                  <Label className="text-xs">Sujet</Label>
                  <Input className="text-xs" placeholder="Ex: Promo été -30%" value={genSubject} onChange={(e) => setGenSubject(e.target.value)} />
                </div>
              </div>
              <div className="flex gap-2">
                <Button onClick={() => genSubject && generateMutation.mutate({ subject: genSubject, tone: genTone, network: genNetwork })} disabled={generateMutation.isPending || !genSubject} className="flex-1 gap-2">
                  {generateMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}Générer le texte
                </Button>
                <Button variant="outline" onClick={() => genSubject && generateImageMutation.mutate({ prompt: genSubject, network: genNetwork })} disabled={generateImageMutation.isPending || !genSubject} className="gap-2">
                  {generateImageMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}Image DALL-E
                </Button>
              </div>

              {genContent && (
                <div className="space-y-3 p-3 rounded-lg bg-muted/50 border">
                  <Textarea value={genContent} onChange={(e) => setGenContent(e.target.value)} rows={4} className="text-sm" />
                  {genHashtags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {genHashtags.map((h) => <Badge key={h} variant="secondary" className="text-xs">#{h}</Badge>)}
                    </div>
                  )}
                  {genImageUrl && <img src={genImageUrl} alt="Generated" className="w-full rounded-lg max-h-60 object-cover" />}
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(genContent); toast.success("Copié !"); }} className="gap-1.5"><Copy className="w-3.5 h-3.5" />Copier</Button>
                    <Button size="sm" onClick={() => handleSavePost(false)} disabled={schedulePostMutation.isPending} className="flex-1 gap-1.5">
                      {schedulePostMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}Sauvegarder
                    </Button>
                    <Button size="sm" onClick={() => handleSavePost(true)} disabled={schedulePostMutation.isPending} className="flex-1 gap-1.5 bg-green-600 hover:bg-green-700">
                      <Send className="w-3.5 h-3.5" />Publier maintenant
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ── ONGLET 5 : POSTS ─────────────────────────────────────── */}
        <TabsContent value="posts" className="space-y-3 pt-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm">Posts ({postsData?.total ?? 0})</h2>
            <Button size="sm" variant="outline" onClick={() => refetchPosts()} className="gap-1.5 h-8"><RefreshCw className="w-3.5 h-3.5" />Actualiser</Button>
          </div>
          {!postsData?.posts?.length && <p className="text-sm text-muted-foreground text-center py-8">Aucun post. Générez du contenu dans l'onglet Générer.</p>}
          <div className="space-y-2">
            {postsData?.posts?.map((post) => (
              <Card key={post.id}>
                <div className="flex items-start gap-3 p-3">
                  <div className="text-lg shrink-0">{NETWORKS.find((n) => n.value === post.network)?.emoji ?? "📱"}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className={`text-[10px] ${post.status === "published" ? "bg-green-100 text-green-700" : post.status === "scheduled" ? "bg-blue-100 text-blue-700" : post.status === "failed" ? "bg-red-100 text-red-700" : "bg-slate-100 text-slate-700"}`}>{post.status}</Badge>
                      <span className="text-xs text-muted-foreground capitalize">{post.network}</span>
                      {post.scheduledAt && <span className="text-xs text-muted-foreground">📅 {new Date(post.scheduledAt).toLocaleDateString()}</span>}
                    </div>
                    <p className="text-sm line-clamp-2">{post.content}</p>
                    {post.error && <p className="text-xs text-red-500 mt-1">{post.error}</p>}
                    {post.platformUrl && <a href={post.platformUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline">Voir le post →</a>}
                  </div>
                  <div className="flex gap-1 shrink-0">
                    {post.status === "draft" && (
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-green-600" onClick={() => publishPostMutation.mutate({ postId: post.id })} disabled={publishPostMutation.isPending}><Send className="w-3 h-3" /></Button>
                    )}
                    {post.status !== "published" && (
                      <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500" onClick={() => deletePostMutation.mutate({ postId: post.id })}><Trash2 className="w-3 h-3" /></Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* ── ONGLET 6 : ANALYTICS ─────────────────────────────────── */}
        <TabsContent value="analytics" className="space-y-4 pt-3">
          {!analytics ? <p className="text-sm text-muted-foreground text-center py-8">Aucune donnée disponible.</p> : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: "Publiés", value: analytics.postsPublished, color: "text-green-600" },
                  { label: "Planifiés", value: analytics.postsScheduled, color: "text-blue-600" },
                  { label: "Échoués", value: analytics.postsFailed, color: "text-red-600" },
                  { label: "Portée totale", value: analytics.totalReach, color: "text-purple-600" },
                ].map((s) => (
                  <Card key={s.label}>
                    <CardContent className="pt-4 text-center">
                      <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                      <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Card>
                <CardHeader><CardTitle className="text-sm">Engagement ({analytics.period})</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-3 gap-4 text-center">
                  <div><p className="text-xl font-bold text-pink-500">❤️ {analytics.totalLikes}</p><p className="text-xs text-muted-foreground">Likes</p></div>
                  <div><p className="text-xl font-bold text-blue-500">💬 {analytics.totalComments}</p><p className="text-xs text-muted-foreground">Commentaires</p></div>
                  <div><p className="text-xl font-bold text-green-500">🔄 {analytics.totalShares}</p><p className="text-xs text-muted-foreground">Partages</p></div>
                </CardContent>
              </Card>
              {analytics.byNetwork.length > 0 && (
                <Card>
                  <CardHeader><CardTitle className="text-sm">Par réseau</CardTitle></CardHeader>
                  <CardContent className="space-y-2">
                    {analytics.byNetwork.map((n) => (
                      <div key={n.network} className="flex items-center justify-between text-sm">
                        <span>{NETWORKS.find((net) => net.value === n.network)?.emoji} {n.network}</span>
                        <Badge variant="secondary">{n.total} posts</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default SocialMediaManager;