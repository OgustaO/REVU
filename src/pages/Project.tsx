/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase, safeUpload } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Share2, ExternalLink, CheckCircle2, RefreshCw, Lock, LockOpen, History, Plus, Trash2, ImageIcon, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Session } from "@supabase/supabase-js";
import { ImageUploadDialog } from "@/components/ImageUploadDialog";
import { NotificationBell } from "@/components/NotificationBell";
import { Textarea } from "@/components/ui/textarea";
import { ImageVersionHistory } from "@/components/ImageVersionHistory";
import { useNotificationSounds } from "@/hooks/useNotificationSounds";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/i18n/LanguageContext";
import { SupabaseSyncHelper } from "@/components/SupabaseSyncHelper";

interface Project {
  id: string;
  title: string;
  description: string | null;
  share_token: string;
  status: string;
  created_at: string;
  cover_image_url: string | null;
}

interface ProjectImage {
  id: string;
  image_url: string;
  image_name: string;
  order_index: number;
  approved: boolean;
  approved_at: string | null;
}

interface Annotation {
  id: string;
  author_name: string;
  content: string;
  position_x: number;
  position_y: number;
  resolved: boolean;
  created_at: string;
  reply?: string | null;
  reply_at?: string | null;
  author_token?: string | null;
}

interface ParsedComment {
  width?: number;
  height?: number;
  text: string;
}

function parseCommentContent(content: string): ParsedComment {
  const match = content.match(/^\[box_v1:([\d.]+),([\d.]+)\](.*)$/s);
  if (match) {
    return {
      width: parseFloat(match[1]),
      height: parseFloat(match[2]),
      text: match[3],
    };
  }
  return { text: content };
}

const Project = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, language } = useLanguage();
  const [session, setSession] = useState<Session | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [images, setImages] = useState<ProjectImage[]>([]);
  const [annotationsByImage, setAnnotationsByImage] = useState<Record<string, Annotation[]>>({});
  const [loading, setLoading] = useState(true);
  const [replaceDialogOpen, setReplaceDialogOpen] = useState(false);
  const [selectedImageForReplace, setSelectedImageForReplace] = useState<ProjectImage | null>(null);
  const [addImagesDialogOpen, setAddImagesDialogOpen] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [coverDialogOpen, setCoverDialogOpen] = useState(false);
  const { playUploadSound, playReplaceSound, playReplySound, playResolveSound } = useNotificationSounds();
  
  const locale = language === "pt" ? "pt-BR" : "en-US";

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
    if (id && session) {
      fetchProjectData();
    }
  }, [id, session]);

  useEffect(() => {
    if (!id) return;

    const channel = supabase
      .channel('project-images-changes')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'project_images',
          filter: `project_id=eq.${id}`
        },
        (payload) => {
          setImages(prev => 
            prev.map(img => 
              img.id === payload.new.id 
                ? { ...img, approved: payload.new.approved, approved_at: payload.new.approved_at }
                : img
            )
          );
          
          if (payload.new.approved) {
            toast.success(t("clientApprovedImage"));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, t]);

  const fetchProjectData = async () => {
    try {
      const { data: projectData, error: projectError } = await supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .single();

      if (projectError) throw projectError;
      setProject(projectData);

      let imagesData = [];
      try {
        const { data, error: imagesError } = await supabase
          .from("project_images")
          .select("id, image_url, image_name, order_index, approved, approved_at")
          .eq("project_id", id)
          .order("order_index");

        if (imagesError) throw imagesError;
        imagesData = data || [];
      } catch (err: any) {
        const errMsg = err?.message || "";
        if (errMsg.includes("approved") || errMsg.includes("does not exist") || errMsg.includes("não existe")) {
          console.warn("Colunas 'approved' ou 'approved_at' não encontradas. Carregando dados sem elas...");
          toast.error(
            "⚠️ Colunas de aprovação não encontradas. Algumas funções de aprovação estão indisponíveis.\n\nPara corrigir, execute no painel SQL Editor do Supabase:\nALTER TABLE project_images ADD COLUMN approved boolean NOT NULL DEFAULT false;\nALTER TABLE project_images ADD COLUMN approved_at timestamp with time zone;",
            { duration: 15000 }
          );
          const { data, error: fallbackError } = await supabase
            .from("project_images")
            .select("id, image_url, image_name, order_index")
            .eq("project_id", id)
            .order("order_index");
          
          if (fallbackError) throw fallbackError;
          imagesData = (data || []).map(img => ({
            ...img,
            approved: false,
            approved_at: null
          }));
        } else {
          throw err;
        }
      }
      setImages(imagesData || []);

      if (imagesData && imagesData.length > 0) {
        const imageIds = imagesData.map((img) => img.id);
        const { data: annotationsData, error: annotationsError } = await supabase
          .from("annotations")
          .select("*")
          .in("project_image_id", imageIds)
          .order("created_at", { ascending: false });

        if (annotationsError) throw annotationsError;

        const grouped = (annotationsData || []).reduce((acc, annotation) => {
          const imageId = annotation.project_image_id;
          if (!acc[imageId]) {
            acc[imageId] = [];
          }
          acc[imageId].push(annotation);
          return acc;
        }, {} as Record<string, Annotation[]>);

        setAnnotationsByImage(grouped);
      }
    } catch (error: any) {
      console.error("Erro ao carregar projeto:", error);
      const details = error?.message || error?.error_description || JSON.stringify(error);
      toast.error(`${t("errorLoadingProject")}: ${details}`);
      navigate("/dashboard");
    } finally {
      setLoading(false);
    }
  };

  const handleShare = () => {
    if (project) {
      const shareUrl = `${window.location.origin}/review/${project.share_token}`;
      navigator.clipboard.writeText(shareUrl);
      toast.success(t("linkCopied"));
    }
  };

  const handleOpenReview = () => {
    if (project) {
      window.open(`/review/${project.share_token}`, "_blank");
    }
  };

  const toggleAnnotationStatus = async (annotationId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from("annotations")
        .update({ resolved: !currentStatus })
        .eq("id", annotationId);

      if (error) throw error;

      setAnnotationsByImage((prev) => {
        const updated = { ...prev };
        for (const imageId in updated) {
          updated[imageId] = updated[imageId].map((ann) =>
            ann.id === annotationId ? { ...ann, resolved: !currentStatus } : ann
          );
        }
        return updated;
      });

      if (!currentStatus) {
        playResolveSound();
      }
      toast.success(currentStatus ? t("commentReopened") : t("commentResolved"));
    } catch (error: any) {
      console.error(error);
      toast.error(t("errorUpdatingComment"));
    }
  };

  const handleReplaceImage = async (file: File) => {
    if (!selectedImageForReplace || !project) return;

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${crypto.randomUUID()}.${fileExt}`;
      const privateStoragePath = `${project.id}/${fileName}`;

      // Try to upload to private bucket first
      const { error: uploadError } = await safeUpload(
        'project-images-private',
        privateStoragePath,
        file,
        {
          cacheControl: '3600',
          upsert: false
        }
      );

      if (uploadError) {
        console.error("Private bucket upload failed, falling back to public:", uploadError);
        // Fallback to public bucket
        const { error: publicUploadError } = await safeUpload(
          'project-images',
          privateStoragePath,
          file,
          {
            cacheControl: '3600',
            upsert: false
          }
        );

        if (publicUploadError) throw publicUploadError;

        const { data: { publicUrl } } = supabase.storage
          .from('project-images')
          .getPublicUrl(privateStoragePath);

        const { error: updateError } = await supabase
          .from('project_images')
          .update({ 
            image_url: publicUrl,
            approved: false,
            approved_at: null,
            private_storage_path: null
          })
          .eq('id', selectedImageForReplace.id);

        if (updateError) throw updateError;

        setImages(prev => 
          prev.map(img => 
            img.id === selectedImageForReplace.id 
              ? { ...img, image_url: publicUrl, approved: false, approved_at: null }
              : img
          )
        );
      } else {
        // Private bucket upload succeeded
        const { data: signedData } = await supabase.storage
          .from('project-images-private')
          .createSignedUrl(privateStoragePath, 60 * 60 * 24 * 365);

        const imageUrl = signedData?.signedUrl || '';

        const { error: updateError } = await supabase
          .from('project_images')
          .update({ 
            image_url: imageUrl,
            approved: false,
            approved_at: null,
            private_storage_path: privateStoragePath
          })
          .eq('id', selectedImageForReplace.id);

        if (updateError) throw updateError;

        setImages(prev => 
          prev.map(img => 
            img.id === selectedImageForReplace.id 
              ? { ...img, image_url: imageUrl, approved: false, approved_at: null }
              : img
          )
        );
      }

      playReplaceSound();
      toast.success(t("imageReplacedSuccess"));
    } catch (error: any) {
      console.error('Error replacing image:', error);
      toast.error(t("errorReplacingImage"));
    }
  };

  const handleAddImages = async (files: File[]) => {
    if (!project) return;

    try {
      const maxOrderIndex = images.length > 0 
        ? Math.max(...images.map(img => img.order_index)) 
        : -1;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const fileExt = file.name.split('.').pop();
        const fileName = `${crypto.randomUUID()}.${fileExt}`;
        const privateStoragePath = `${project.id}/${fileName}`;

        // Try to upload to private bucket first
        const { error: uploadError } = await safeUpload(
          'project-images-private',
          privateStoragePath,
          file,
          {
            cacheControl: '3600',
            upsert: false
          }
        );

        if (uploadError) {
          console.error("Private bucket upload failed, falling back to public:", uploadError);
          // Fallback to public bucket
          const { error: publicUploadError } = await safeUpload(
            'project-images',
            privateStoragePath,
            file,
            {
              cacheControl: '3600',
              upsert: false
            }
          );

          if (publicUploadError) throw publicUploadError;

          const { data: { publicUrl } } = supabase.storage
            .from('project-images')
            .getPublicUrl(privateStoragePath);

          const { data: newImage, error: insertError } = await supabase
            .from('project_images')
            .insert({
              project_id: project.id,
              image_url: publicUrl,
              image_name: file.name,
              order_index: maxOrderIndex + 1 + i
            })
            .select()
            .single();

          if (insertError) throw insertError;

          if (newImage) {
            setImages(prev => [...prev, newImage]);
            playUploadSound();
          }
        } else {
          // Private bucket upload succeeded
          const { data: signedData } = await supabase.storage
            .from('project-images-private')
            .createSignedUrl(privateStoragePath, 60 * 60 * 24 * 365);

          const imageUrl = signedData?.signedUrl || '';

          const { data: newImage, error: insertError } = await supabase
            .from('project_images')
            .insert({
              project_id: project.id,
              image_url: imageUrl,
              image_name: file.name,
              order_index: maxOrderIndex + 1 + i,
              private_storage_path: privateStoragePath
            })
            .select()
            .single();

          if (insertError) throw insertError;

          if (newImage) {
            setImages(prev => [...prev, newImage]);
            playUploadSound();
          }
        }
      }
    } catch (error: any) {
      console.error('Error adding images:', error);
      toast.error(t("errorAddingImages"));
    }
  };

  const handleReplyAnnotation = async (annotationId: string, reply: string) => {
    try {
      const { error } = await supabase
        .from("annotations")
        .update({ 
          reply,
          reply_at: new Date().toISOString(),
          resolved: true
        })
        .eq("id", annotationId);

      if (error) throw error;

      setAnnotationsByImage((prev) => {
        const updated = { ...prev };
        for (const imageId in updated) {
          updated[imageId] = updated[imageId].map((ann) =>
            ann.id === annotationId 
              ? { ...ann, reply, reply_at: new Date().toISOString(), resolved: true } 
              : ann
          );
        }
        return updated;
      });

      setReplyingTo(null);
      setReplyText("");
      playReplySound();
      toast.success(t("replySentResolved"));
    } catch (error: any) {
      console.error(error);
      toast.error(t("errorSendingReply"));
    }
  };

  const handleDeleteAnnotation = async (annotationId: string) => {
    if (!window.confirm(t("confirmDeleteComment"))) return;

    try {
      const { error } = await supabase
        .from("annotations")
        .delete()
        .eq("id", annotationId);

      if (error) throw error;

      setAnnotationsByImage((prev) => {
        const updated = { ...prev };
        for (const imageId in updated) {
          updated[imageId] = updated[imageId].filter((ann) => ann.id !== annotationId);
        }
        return updated;
      });

      toast.success(t("commentDeleted"));
    } catch (error: any) {
      console.error(error);
      toast.error(t("errorDeletingComment"));
    }
  };

  const handleCloseProject = async () => {
    if (!project) return;

    try {
      const { error } = await supabase
        .from("projects")
        .update({ status: "closed" })
        .eq("id", project.id);

      if (error) throw error;

      setProject({ ...project, status: "closed" });
      toast.success(t("projectClosedSuccess"));
    } catch (error: any) {
      console.error(error);
      toast.error(t("errorClosingProject"));
    }
  };

  const handleReopenProject = async () => {
    if (!project) return;

    try {
      const { error } = await supabase
        .from("projects")
        .update({ status: "active" })
        .eq("id", project.id);

      if (error) throw error;

      setProject({ ...project, status: "active" });
      toast.success(t("projectReopenedSuccess"));
    } catch (error: any) {
      console.error(error);
      toast.error(t("errorReopeningProject"));
    }
  };

  const handleCoverUpload = async (file: File) => {
    if (!project) return;

    try {
      const fileExt = file.name.split('.').pop();
      const coverFileName = `${project.id}/cover-${Date.now()}.${fileExt}`;

      const { error: uploadError } = await safeUpload(
        'project-images',
        coverFileName,
        file,
        {
          cacheControl: '3600',
          upsert: false
        }
      );

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('project-images')
        .getPublicUrl(coverFileName);

      const { error: updateError } = await supabase
        .from('projects')
        .update({ cover_image_url: publicUrl })
        .eq('id', project.id);

      if (updateError) throw updateError;

      setProject({ ...project, cover_image_url: publicUrl });
      setCoverDialogOpen(false);
      toast.success(t("coverUpdatedSuccess"));
    } catch (error: any) {
      console.error(error);
      toast.error(t("errorUpdatingCover"));
    }
  };

  const handleRemoveCover = async () => {
    if (!project) return;

    try {
      const { error } = await supabase
        .from('projects')
        .update({ cover_image_url: null })
        .eq('id', project.id);

      if (error) throw error;

      setProject({ ...project, cover_image_url: null });
      toast.success(t("coverRemoved"));
    } catch (error: any) {
      console.error(error);
      toast.error(t("errorRemovingCover"));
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

  if (!project) {
    return null;
  }

  const totalAnnotations = Object.values(annotationsByImage).reduce(
    (sum, annotations) => sum + annotations.length,
    0
  );
  const resolvedAnnotations = Object.values(annotationsByImage).reduce(
    (sum, annotations) => sum + annotations.filter((a) => a.resolved).length,
    0
  );
  const approvedImages = images.filter(img => img.approved).length;
  const allImagesApproved = images.length > 0 && approvedImages === images.length;
  const canCloseProject = allImagesApproved && project.status === "active";
  const projectIsClosed = project.status === "closed";

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <Button variant="ghost" onClick={() => navigate("/dashboard")} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            {t("back")}
          </Button>

          <div className="flex items-center gap-2">
            <LanguageToggle />
            <NotificationBell />
            {projectIsClosed ? (
              <Button variant="outline" onClick={handleReopenProject} className="gap-2">
                <LockOpen className="h-4 w-4" />
                {t("reopenProject")}
              </Button>
            ) : canCloseProject ? (
              <Button variant="default" onClick={handleCloseProject} className="gap-2 bg-green-600 hover:bg-green-700">
                <Lock className="h-4 w-4" />
                {t("closeProject")}
              </Button>
            ) : null}
            <Button variant="outline" onClick={handleOpenReview} className="gap-2">
              <ExternalLink className="h-4 w-4" />
              {t("openReview")}
            </Button>
            <Button variant="outline" onClick={() => setAddImagesDialogOpen(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              {t("addImages")}
            </Button>
            <Button onClick={handleShare} className="gap-2">
              <Share2 className="h-4 w-4" />
              {t("share")}
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <SupabaseSyncHelper />
        <div className="max-w-4xl mx-auto">
          {/* Cover Image Section */}
          <div className="mb-6">
            {project.cover_image_url ? (
              <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border group">
                <img
                  src={project.cover_image_url}
                  alt={`${t("coverPreview")} ${project.title}`}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  <label htmlFor="cover-change" className="cursor-pointer">
                    <input
                      type="file"
                      id="cover-change"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          handleCoverUpload(e.target.files[0]);
                        }
                      }}
                    />
                    <Button variant="secondary" size="sm" className="gap-2" asChild>
                      <span>
                        <ImageIcon className="h-4 w-4" />
                        {t("changeCover")}
                      </span>
                    </Button>
                  </label>
                  <Button variant="destructive" size="sm" className="gap-2" onClick={handleRemoveCover}>
                    <X className="h-4 w-4" />
                    {t("remove")}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  id="cover-upload-project"
                  onChange={(e) => {
                    if (e.target.files?.[0]) {
                      handleCoverUpload(e.target.files[0]);
                    }
                  }}
                />
                <label htmlFor="cover-upload-project" className="cursor-pointer">
                  <ImageIcon className="h-10 w-10 mx-auto mb-2 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground mb-1">
                    {t("addProjectCover")}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {t("coverAppearsOnCard")}
                  </p>
                </label>
              </div>
            )}
          </div>

          <div className="mb-8">
            <h1 className="text-3xl font-bold mb-2">{project.title}</h1>
            {project.description && (
              <p className="text-muted-foreground">{project.description}</p>
            )}
            <div className="flex items-center gap-4 mt-4 flex-wrap">
              {projectIsClosed ? (
                <Badge variant="default" className="bg-gray-600 hover:bg-gray-700 gap-1">
                  <Lock className="h-3 w-3" />
                  {t("projectClosed")}
                </Badge>
              ) : (
                <Badge variant="outline" className="capitalize">
                  {project.status === "active" ? t("active") : project.status}
                </Badge>
              )}
              <span className="text-sm text-muted-foreground">
                {totalAnnotations} {totalAnnotations !== 1 ? t("commentsPlural") : t("comments")} ({resolvedAnnotations} {resolvedAnnotations !== 1 ? t("resolvedPlural") : t("resolvedSingular")})
              </span>
              <span className="text-sm text-muted-foreground">
                {approvedImages} {t("of")} {images.length} {images.length !== 1 ? t("imagesApprovedPlural") : t("imagesApproved")}
              </span>
              {allImagesApproved && !projectIsClosed && (
                <Badge variant="default" className="bg-green-600 hover:bg-green-700 gap-1">
                  <CheckCircle2 className="h-3 w-3" />
                  {t("readyToClose")}
                </Badge>
              )}
            </div>
          </div>

          {images.length === 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>{t("noImages")}</CardTitle>
                <CardDescription>
                  {t("projectNoImages")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button onClick={() => setAddImagesDialogOpen(true)} className="gap-2">
                  <Plus className="h-4 w-4" />
                  {t("addImages")}
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-8">
              {images.map((image) => {
                const imageAnnotations = annotationsByImage[image.id] || [];
                const unresolvedCount = imageAnnotations.filter((a) => !a.resolved).length;

                return (
                  <Card key={image.id} className="shadow-elegant">
                    <CardHeader>
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <CardTitle className="text-lg">{image.image_name}</CardTitle>
                        <div className="flex items-center gap-2">
                          <ImageVersionHistory 
                            imageId={image.id} 
                            imageName={image.image_name}
                            currentImageUrl={image.image_url}
                            onRestore={fetchProjectData}
                            trigger={
                              <Button variant="outline" size="sm" className="gap-2">
                                <History className="h-4 w-4" />
                                {t("history")}
                              </Button>
                            }
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedImageForReplace(image);
                              setReplaceDialogOpen(true);
                            }}
                          >
                            <RefreshCw className="h-4 w-4 mr-2" />
                            {t("replace")}
                          </Button>
                          {image.approved && (
                            <Badge variant="default" className="bg-green-600 hover:bg-green-700 gap-1">
                              <CheckCircle2 className="h-3 w-3" />
                              {t("approvedByClient")}
                            </Badge>
                          )}
                          {imageAnnotations.length > 0 && (
                            <Badge variant={unresolvedCount > 0 ? "destructive" : "secondary"}>
                              {unresolvedCount} {unresolvedCount !== 1 ? t("pendingCountPlural") : t("pendingCount")}
                            </Badge>
                          )}
                        </div>
                      </div>
                      {image.approved && image.approved_at && (
                        <p className="text-xs text-muted-foreground">
                          {t("approvedOn")} {new Date(image.approved_at).toLocaleString(locale)}
                        </p>
                      )}
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <img
                        src={image.image_url}
                        alt={image.image_name}
                        className="w-full rounded-lg"
                      />

                      {imageAnnotations.length > 0 && (
                        <div className="space-y-3">
                          <h4 className="font-semibold text-sm">{t("commentsPlural")}:</h4>
                          {imageAnnotations.map((annotation) => (
                            <div
                              key={annotation.id}
                              className={`p-4 rounded-lg border ${
                                annotation.resolved
                                  ? "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800"
                                  : "bg-card border-border"
                              }`}
                            >
                              <div className="flex items-start justify-between mb-2">
                                <div>
                                  <p className="font-medium text-sm">{annotation.author_name}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {new Date(annotation.created_at).toLocaleString(locale)}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  {annotation.resolved && (
                                    <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
                                      <CheckCircle2 className="h-4 w-4" />
                                      <span className="text-xs font-medium">{t("resolved")}</span>
                                    </div>
                                  )}
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() =>
                                      toggleAnnotationStatus(annotation.id, annotation.resolved)
                                    }
                                  >
                                    {annotation.resolved ? t("reopen") : t("resolve")}
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-8 w-8 text-destructive hover:text-destructive"
                                    onClick={() => handleDeleteAnnotation(annotation.id)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </div>
                              </div>
                              <p className="text-sm mb-3">
                                {parseCommentContent(annotation.content).text}
                                {parseCommentContent(annotation.content).width !== undefined && (
                                  <span className="ml-2 text-xs text-amber-600 dark:text-amber-400 font-mono bg-amber-50 dark:bg-amber-950/40 px-1.5 py-0.5 rounded border border-amber-200/50">
                                    [Área Selecionada]
                                  </span>
                                )}
                              </p>
                              
                              {annotation.reply && (
                                <div className="mt-3 pt-3 border-t border-border/50 bg-muted/30 -mx-4 -mb-4 px-4 py-3 rounded-b-lg">
                                  <p className="font-semibold text-xs text-muted-foreground mb-1">
                                    {t("yourReply")}
                                  </p>
                                  <p className="text-sm">{annotation.reply}</p>
                                  {annotation.reply_at && (
                                    <p className="text-xs text-muted-foreground mt-1">
                                      {new Date(annotation.reply_at).toLocaleString(locale)}
                                    </p>
                                  )}
                                </div>
                              )}

                              {!annotation.reply && (
                                <div className="mt-3">
                                  {replyingTo === annotation.id ? (
                                    <div className="space-y-2">
                                      <Textarea
                                        placeholder={t("writeYourReply")}
                                        value={replyText}
                                        onChange={(e) => setReplyText(e.target.value)}
                                        rows={3}
                                        className="text-sm"
                                      />
                                      <div className="flex gap-2">
                                        <Button
                                          size="sm"
                                          variant="outline"
                                          onClick={() => {
                                            setReplyingTo(null);
                                            setReplyText("");
                                          }}
                                        >
                                          {t("cancel")}
                                        </Button>
                                        <Button
                                          size="sm"
                                          onClick={() => handleReplyAnnotation(annotation.id, replyText)}
                                          disabled={!replyText.trim()}
                                        >
                                          {t("sendAndResolve")}
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => setReplyingTo(annotation.id)}
                                    >
                                      {t("reply")}
                                    </Button>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <ImageUploadDialog
        open={replaceDialogOpen}
        onOpenChange={setReplaceDialogOpen}
        onUpload={handleReplaceImage}
        currentImageUrl={selectedImageForReplace?.image_url}
        title={t("replaceImage")}
        mode="replace"
      />

      <ImageUploadDialog
        open={addImagesDialogOpen}
        onOpenChange={setAddImagesDialogOpen}
        onUpload={async () => {}}
        onUploadMultiple={handleAddImages}
        title={t("addImages")}
        mode="add"
        multiple={true}
      />
    </div>
  );
};

export default Project;