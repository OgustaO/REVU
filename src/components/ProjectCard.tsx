import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Share2, Trash2, Eye, Lock } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/i18n/LanguageContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface ProjectCardProps {
  project: {
    id: string;
    title: string;
    description: string | null;
    created_at: string;
    status: string;
    share_token: string;
    cover_image_url: string | null;
  };
  onDelete: (id: string) => void;
}

export const ProjectCard = ({ project, onDelete }: ProjectCardProps) => {
  const navigate = useNavigate();
  const { t, language } = useLanguage();

  const handleShare = () => {
    const shareUrl = `${window.location.origin}/review/${project.share_token}`;
    navigator.clipboard.writeText(shareUrl);
    toast.success(t("linkCopied"));
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(language === "pt" ? "pt-BR" : "en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  return (
    <Card className="shadow-elegant hover:shadow-glow transition-all duration-300 group overflow-hidden">
      {project.cover_image_url && (
        <div className="aspect-video w-full overflow-hidden">
          <img
            src={project.cover_image_url}
            alt={`${t("coverPreview")} ${project.title}`}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      )}
      <CardHeader>
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1">
            <CardTitle className="group-hover:text-primary transition-colors">
              {project.title}
            </CardTitle>
            <CardDescription>
              {project.description || t("noDescription")}
            </CardDescription>
          </div>
          {project.status === "closed" && (
            <Badge variant="secondary" className="gap-1">
              <Lock className="h-3 w-3" />
              {t("closed")}
            </Badge>
          )}
        </div>
      </CardHeader>
      
      <CardContent>
        <div className="text-sm text-muted-foreground">
          <p>{t("createdOn")} {formatDate(project.created_at)}</p>
        </div>
      </CardContent>
      
      <CardFooter className="flex gap-2">
        <Button
          variant="default"
          size="sm"
          className="flex-1 gap-2"
          onClick={() => navigate(`/projects/${project.id}`)}
        >
          <Eye className="h-4 w-4" />
          {t("view")}
        </Button>
        
        <Button
          variant="outline"
          size="sm"
          onClick={handleShare}
          className="gap-2"
        >
          <Share2 className="h-4 w-4" />
          {t("share")}
        </Button>
        
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="destructive" size="sm">
              <Trash2 className="h-4 w-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("deleteProject")}</AlertDialogTitle>
              <AlertDialogDescription>
                {t("deleteProjectDesc")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={() => onDelete(project.id)}>
                {t("delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardFooter>
    </Card>
  );
};