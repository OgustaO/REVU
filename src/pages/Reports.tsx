/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Session } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { ArrowLeft, CheckCircle, Clock, Image } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ThemeToggle } from "@/components/ThemeToggle";
import { NotificationBell } from "@/components/NotificationBell";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/i18n/LanguageContext";

interface ProjectStats {
  id: string;
  title: string;
  status: string;
  total_images: number;
  approved_images: number;
  pending_images: number;
  approval_rate: number;
}

const Reports = () => {
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const [session, setSession] = useState<Session | null>(null);
  const [projectStats, setProjectStats] = useState<ProjectStats[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        if (!session) {
          navigate("/auth");
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (!session) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (session) {
      fetchProjectStats();
    }
  }, [session]);

  const fetchProjectStats = async () => {
    try {
      const { data: projects, error: projectsError } = await supabase
        .from("projects")
        .select("id, title, status")
        .order("created_at", { ascending: false });

      if (projectsError) throw projectsError;

      let images: any[] = [];
      try {
        const { data, error: imagesError } = await supabase
          .from("project_images")
          .select("project_id, approved");

        if (imagesError) throw imagesError;
        images = data || [];
      } catch (err: any) {
        const errMsg = err?.message || "";
        if (errMsg.includes("approved") || errMsg.includes("does not exist") || errMsg.includes("não existe")) {
          console.warn("Coluna 'approved' não encontrada no Reports. Carregando dados sem ela...");
          const { data, error: fallbackError } = await supabase
            .from("project_images")
            .select("project_id");
          
          if (fallbackError) throw fallbackError;
          images = (data || []).map(img => ({
            ...img,
            approved: false
          }));
        } else {
          throw err;
        }
      }

      const stats: ProjectStats[] = (projects || []).map((project) => {
        const projectImages = (images || []).filter(
          (img) => img.project_id === project.id
        );
        const total = projectImages.length;
        const approved = projectImages.filter((img) => img.approved).length;
        const pending = total - approved;
        const rate = total > 0 ? (approved / total) * 100 : 0;

        return {
          id: project.id,
          title: project.title,
          status: project.status,
          total_images: total,
          approved_images: approved,
          pending_images: pending,
          approval_rate: rate,
        };
      });

      setProjectStats(stats);
    } catch (error) {
      console.error("Error fetching project stats:", error);
    } finally {
      setLoading(false);
    }
  };

  const totals = projectStats.reduce(
    (acc, project) => ({
      total_images: acc.total_images + project.total_images,
      approved_images: acc.approved_images + project.approved_images,
      pending_images: acc.pending_images + project.pending_images,
    }),
    { total_images: 0, approved_images: 0, pending_images: 0 }
  );

  const overallRate =
    totals.total_images > 0
      ? (totals.approved_images / totals.total_images) * 100
      : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-subtle flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">{t("loadingReports")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate("/dashboard")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
              {t("reports")}
            </h1>
          </div>
          
          <div className="flex items-center gap-3">
            <LanguageToggle />
            <ThemeToggle />
            <NotificationBell />
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card className="bg-card/80 backdrop-blur-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Image className="h-4 w-4" />
                {t("totalImages")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{totals.total_images}</div>
            </CardContent>
          </Card>

          <Card className="bg-card/80 backdrop-blur-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                {t("approved")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-green-500">
                {totals.approved_images}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/80 backdrop-blur-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-2">
                <Clock className="h-4 w-4 text-yellow-500" />
                {t("pendingImages")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold text-yellow-500">
                {totals.pending_images}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/80 backdrop-blur-sm">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {t("approvalRate")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{overallRate.toFixed(1)}%</div>
              <Progress value={overallRate} className="mt-2" />
            </CardContent>
          </Card>
        </div>

        <Card className="bg-card/80 backdrop-blur-sm">
          <CardHeader>
            <CardTitle>{t("detailsByProject")}</CardTitle>
          </CardHeader>
          <CardContent>
            {projectStats.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">
                {t("noProjectsFound")}
              </p>
            ) : (
              <div className="space-y-4">
                {projectStats.map((project) => (
                  <div
                    key={project.id}
                    className="p-4 rounded-lg bg-background/50 border border-border/50 hover:border-primary/30 transition-colors cursor-pointer"
                    onClick={() => navigate(`/projects/${project.id}`)}
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <h3 className="font-semibold">{project.title}</h3>
                        <span
                          className={`px-2 py-0.5 text-xs rounded-full ${
                            project.status === "active"
                              ? "bg-green-500/20 text-green-500"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {project.status === "active" ? t("active") : t("closed")}
                        </span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {project.total_images} {t("images").toLowerCase()}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-4 mb-3">
                      <div className="text-center">
                        <div className="text-lg font-semibold text-green-500">
                          {project.approved_images}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {t("approved")}
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-semibold text-yellow-500">
                          {project.pending_images}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {t("pendingImages")}
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-lg font-semibold">
                          {project.approval_rate.toFixed(0)}%
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {t("rate")}
                        </div>
                      </div>
                    </div>

                    <Progress value={project.approval_rate} className="h-2" />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default Reports;