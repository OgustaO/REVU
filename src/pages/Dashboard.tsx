import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Session, User } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { PlusCircle, LogOut, BarChart3 } from "lucide-react";
import { ProjectCard } from "@/components/ProjectCard";
import { toast } from "sonner";
import { NotificationBell } from "@/components/NotificationBell";
import { ThemeToggle } from "@/components/ThemeToggle";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/i18n/LanguageContext";

interface Project {
  id: string;
  title: string;
  description: string | null;
  created_at: string;
  status: string;
  share_token: string;
  cover_image_url: string | null;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);
        
        if (!session) {
          navigate("/auth");
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      
      if (!session) {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  useEffect(() => {
    if (user) {
      fetchProjects();
    }
  }, [user]);

  const fetchProjects = async () => {
    try {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) throw error;

      setProjects(data || []);
    } catch (error: any) {
      toast.error(t("errorLoadingProjects"));
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
  };

  const handleDeleteProject = async (projectId: string) => {
    try {
      const { error } = await supabase
        .from("projects")
        .delete()
        .eq("id", projectId);

      if (error) throw error;

      setProjects(projects.filter((p) => p.id !== projectId));
      toast.success(t("projectDeleted"));
    } catch (error: any) {
      toast.error(t("errorDeletingProject"));
      console.error(error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-subtle flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
          <p className="mt-4 text-muted-foreground">{t("loading")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-3xl font-bold bg-gradient-primary bg-clip-text text-transparent">
            Revu
          </h1>
          
          <div className="flex items-center gap-3">
            <LanguageToggle />
            <ThemeToggle />
            <NotificationBell />
            <Button variant="outline" onClick={() => navigate("/reports")} className="gap-2">
              <BarChart3 className="h-4 w-4" />
              {t("reports")}
            </Button>
            <Button onClick={() => navigate("/projects/new")} className="gap-2 shadow-glow">
              <PlusCircle className="h-4 w-4" />
              {t("newProject")}
            </Button>
            
            <Button variant="ghost" onClick={handleSignOut} className="gap-2">
              <LogOut className="h-4 w-4" />
              {t("signOut")}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        {projects.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-gradient-neon flex items-center justify-center shadow-glow">
              <PlusCircle className="h-12 w-12 text-primary" />
            </div>
            <h3 className="text-xl font-semibold mb-2">{t("noProjectsYet")}</h3>
            <p className="text-muted-foreground mb-6">
              {t("createFirstProjectDesc")}
            </p>
            <Button onClick={() => navigate("/projects/new")} size="lg">
              {t("createFirstProject")}
            </Button>
          </div>
        ) : (
          <>
            {/* Projetos Ativos */}
            {projects.filter(p => p.status === 'active').length > 0 && (
              <div className="mb-12">
                <div className="mb-6">
                  <h2 className="text-3xl font-bold mb-2">{t("openProjects")}</h2>
                  <p className="text-muted-foreground">
                    {t("openProjectsDesc")}
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {projects
                    .filter(p => p.status === 'active')
                    .map((project) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        onDelete={handleDeleteProject}
                      />
                    ))}
                </div>
              </div>
            )}

            {/* Projetos Fechados */}
            {projects.filter(p => p.status !== 'active').length > 0 && (
              <div>
                <div className="mb-6">
                  <h2 className="text-3xl font-bold mb-2">{t("closedProjects")}</h2>
                  <p className="text-muted-foreground">
                    {t("closedProjectsDesc")}
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 opacity-75">
                  {projects
                    .filter(p => p.status !== 'active')
                    .map((project) => (
                      <ProjectCard
                        key={project.id}
                        project={project}
                        onDelete={handleDeleteProject}
                      />
                    ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};

export default Dashboard;