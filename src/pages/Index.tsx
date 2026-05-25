import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, CheckCircle } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/i18n/LanguageContext";

const Index = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            Revu
          </h1>
          
          <div className="flex items-center gap-4">
            <LanguageToggle />
            <ThemeToggle />
            <Button variant="ghost" onClick={() => navigate("/auth")}>
              {t("signIn")}
            </Button>
            <Button onClick={() => navigate("/auth")} className="shadow-glow">
              {t("startFree")}
            </Button>
          </div>
        </div>
      </header>

      <main>
        <section className="container mx-auto px-4 py-20 text-center">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-primary bg-clip-text text-transparent">
              {t("heroTitle")}
              <br />
              {t("heroTitleLine2")}
            </h2>
            <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              {t("heroDescription")}
            </p>
            <Button size="lg" onClick={() => navigate("/auth")} className="gap-2 shadow-glow">
              {t("createFreeAccount")}
              <ArrowRight className="h-5 w-5" />
            </Button>
          </div>
        </section>

        <section className="container mx-auto px-4 py-16">
          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            <div className="text-center p-6">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-primary flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-2">{t("simpleUpload")}</h3>
              <p className="text-muted-foreground">
                {t("simpleUploadDesc")}
              </p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-primary flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-2">{t("easySharing")}</h3>
              <p className="text-muted-foreground">
                {t("easySharingDesc")}
              </p>
            </div>

            <div className="text-center p-6">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gradient-primary flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-white" />
              </div>
              <h3 className="text-xl font-semibold mb-2">{t("directFeedback")}</h3>
              <p className="text-muted-foreground">
                {t("directFeedbackDesc")}
              </p>
            </div>
          </div>
        </section>

        <section className="container mx-auto px-4 py-20 text-center">
          <div className="max-w-2xl mx-auto">
            <h3 className="text-3xl font-bold mb-6">{t("readyToStart")}</h3>
            <p className="text-lg text-muted-foreground mb-8">
              {t("readyToStartDesc")}
            </p>
            <Button size="lg" onClick={() => navigate("/auth")} className="gap-2 shadow-glow">
              {t("startNow")}
              <ArrowRight className="h-5 w-5" />
            </Button>
          </div>
        </section>
      </main>

      <footer className="border-t border-border/50 bg-card/50 backdrop-blur-sm mt-20">
        <div className="container mx-auto px-4 py-6 text-center text-sm text-muted-foreground">
          <p>© 2024 Revu. {t("allRightsReserved")}</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;