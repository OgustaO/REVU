/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useState, useMemo } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { ImageAnnotator } from "@/components/ImageAnnotator";
import { ImageVersionHistory } from "@/components/ImageVersionHistory";
import { History, Heart, Filter } from "lucide-react";
import { useNotificationSounds } from "@/hooks/useNotificationSounds";
import { Badge } from "@/components/ui/badge";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/i18n/LanguageContext";
import { SupabaseSyncHelper } from "@/components/SupabaseSyncHelper";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;

interface Project {
  id: string;
  title: string;
  description: string | null;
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

const generateUUID = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

const getAuthorToken = (): string => {
  let token = localStorage.getItem("annotation_author_token");
  const uuidRegex = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
  if (!token || !uuidRegex.test(token)) {
    token = generateUUID();
    localStorage.setItem("annotation_author_token", token);
  }
  return token;
};

const Review = () => {
  const { shareToken } = useParams();
  const { t } = useLanguage();
  const [project, setProject] = useState<Project | null>(null);
  const [images, setImages] = useState<ProjectImage[]>([]);
  const [annotationsByImage, setAnnotationsByImage] = useState<Record<string, Annotation[]>>({});
  const [loading, setLoading] = useState(true);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const { playCommentSound } = useNotificationSounds();
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [showOnlyFavorites, setShowOnlyFavorites] = useState(false);
  const authorToken = getAuthorToken();

  useEffect(() => {
    if (shareToken) {
      fetchProjectData();
      fetchFavorites();
    }
  }, [shareToken]);

  const fetchProjectData = async () => {
    try {
      let projectData = null;
      let projectError = null;

      try {
        const { data, error } = await supabase
          .rpc("get_project_by_share_token", { p_share_token: shareToken })
          .single();
        if (error) throw error;
        projectData = data;
      } catch (err: any) {
        console.warn("RPC get_project_by_share_token failed, trying direct query fallback:", err);
        const { data, error: directError } = await supabase
          .from("projects")
          .select("id, title, description")
          .eq("share_token", shareToken)
          .maybeSingle();
        
        if (directError) {
          projectError = directError;
        } else {
          projectData = data;
        }
      }

      if (projectError) throw projectError;
      if (!projectData) throw new Error("Project not found");
      
      setProject({
        id: projectData.id,
        title: projectData.title,
        description: projectData.description
      });

      let imagesData = [];
      try {
        const { data, error } = await supabase
          .rpc("get_project_images_by_share_token", { p_share_token: shareToken });
        if (error) throw error;
        imagesData = data || [];
      } catch (err: any) {
        console.warn("RPC get_project_images_by_share_token failed, trying direct query fallback:", err);
        try {
          const { data, error: imagesError } = await supabase
            .from("project_images")
            .select("id, image_url, image_name, order_index, approved, approved_at")
            .eq("project_id", projectData.id)
            .order("order_index");

          if (imagesError) {
            console.warn("Direct query failed or column 'approved' missing, attempting standard fallback:", imagesError);
            const { data: fallbackData, error: fallbackError } = await supabase
              .from("project_images")
              .select("id, image_url, image_name, order_index")
              .eq("project_id", projectData.id)
              .order("order_index");
            
            if (fallbackError) throw fallbackError;
            imagesData = (fallbackData || []).map((img: any) => ({
              ...img,
              approved: false,
              approved_at: null
            }));
          } else {
            imagesData = data || [];
          }
        } catch (innerErr) {
          console.error("Direct images query fallback failed:", innerErr);
        }
      }

      setImages(imagesData || []);

      if (imagesData && imagesData.length > 0) {
        fetchAnnotations(imagesData.map((img: ProjectImage) => img.id));
      }
    } catch (error: any) {
      console.error(error);
      toast.error(t("projectNotFound"));
    } finally {
      setLoading(false);
    }
  };

  const fetchFavorites = async () => {
    try {
      let data = null;
      let rpcError = null;

      try {
        const { data: fData, error: fError } = await supabase.rpc("get_favorites_by_share_token", {
          p_share_token: shareToken,
          p_author_token: authorToken
        });
        data = fData;
        rpcError = fError;
      } catch (e) {
        rpcError = e;
      }

      if (rpcError) {
        console.warn("RPC get_favorites_by_share_token failed, trying direct query fallback:", rpcError);
        const { data: directData, error: directError } = await supabase
          .from("project_image_favorites")
          .select("project_image_id")
          .eq("author_token", authorToken);
        
        if (!directError) {
          data = directData;
        } else {
          throw directError;
        }
      }

      const favoriteIds = new Set<string>(data?.map((f: any) => f.project_image_id || f.id) || []);
      setFavorites(favoriteIds);
    } catch (error: any) {
      console.error("Error fetching favorites:", error);
    }
  };

  const handleToggleFavorite = async (imageId: string) => {
    try {
      let resultData = null;
      let rpcError = null;

      try {
        const { data, error } = await supabase.rpc("toggle_favorite_with_share_token", {
          p_share_token: shareToken,
          p_project_image_id: imageId,
          p_author_token: authorToken
        });
        resultData = data;
        rpcError = error;
      } catch (e) {
        rpcError = e;
      }

      if (rpcError) {
        console.warn("RPC toggle_favorite_with_share_token failed, trying direct query fallback:", rpcError);
        const { data: existing, error: checkError } = await supabase
          .from("project_image_favorites")
          .select("id")
          .eq("project_image_id", imageId)
          .eq("author_token", authorToken)
          .maybeSingle();
        
        if (checkError) throw checkError;

        if (existing) {
          const { error: delError } = await supabase
            .from("project_image_favorites")
            .delete()
            .eq("id", existing.id);
          
          if (delError) throw delError;
          resultData = false;
        } else {
          const { error: insError } = await supabase
            .from("project_image_favorites")
            .insert({
              project_image_id: imageId,
              author_token: authorToken
            });
          
          if (insError) throw insError;
          resultData = true;
        }
      }

      setFavorites(prev => {
        const newFavorites = new Set(prev);
        if (resultData) {
          newFavorites.add(imageId);
          toast.success(t("addedToFavorites"));
        } else {
          newFavorites.delete(imageId);
          toast.success(t("removedFromFavorites"));
        }
        return newFavorites;
      });
    } catch (error: any) {
      console.error(error);
      toast.error(t("errorUpdatingFavorites"));
    }
  };

  const fetchAnnotations = async (imageIds: string[]) => {
    try {
      const annotationsPromises = imageIds.map(async (imageId) => {
        try {
          const { data, error } = await supabase.rpc("get_annotations_by_share_token", {
            p_share_token: shareToken,
            p_project_image_id: imageId
          });
          if (error) throw error;
          return { data, error: null };
        } catch (err: any) {
          console.warn(`RPC get_annotations_by_share_token failed for image ${imageId}, trying direct query fallback:`, err);
          const { data, error: directError } = await supabase
            .from("annotations")
            .select("*")
            .eq("project_image_id", imageId);
          
          return { data, error: directError };
        }
      });

      const results = await Promise.all(annotationsPromises);
      
      const grouped: Record<string, Annotation[]> = {};
      results.forEach((result, index) => {
        if (!result.error && result.data) {
          grouped[imageIds[index]] = (result.data || []).sort(
            (a: Annotation, b: Annotation) => 
              new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
          );
        }
      });

      setAnnotationsByImage(grouped);
    } catch (error: any) {
      console.error(error);
    }
  };

  const handleApproveImage = async (imageId: string, approved: boolean = true) => {
    try {
      let rpcError = null;
      try {
        const { error } = await supabase.rpc("approve_image_with_share_token", {
          p_share_token: shareToken,
          p_image_id: imageId,
          p_approved: approved
        });
        rpcError = error;
      } catch (e) {
        rpcError = e;
      }

      if (rpcError) {
        console.warn("RPC approve_image_with_share_token failed, trying direct table update fallback:", rpcError);
        const { error: updateError } = await supabase
          .from("project_images")
          .update({
            approved,
            approved_at: approved ? new Date().toISOString() : null
          })
          .eq("id", imageId);
        
        if (updateError) throw updateError;
      }

      setImages(prev => 
        prev.map(img => 
          img.id === imageId 
            ? { ...img, approved, approved_at: new Date().toISOString() }
            : img
        )
      );
      toast.success(approved ? t("imageApprovedSuccess") : t("imageRejected"));
    } catch (error: any) {
      console.error(error);
      toast.error(approved ? t("errorApprovingImage") : t("errorRejectingImage"));
    }
  };

  const handleAddAnnotation = async (
    imageId: string,
    authorName: string,
    authorEmail: string,
    content: string,
    positionX: number,
    positionY: number,
    authorToken: string
  ) => {
    try {
      const { data, error } = await supabase.rpc("add_annotation_with_share_token", {
        p_share_token: shareToken,
        p_project_image_id: imageId,
        p_author_name: authorName,
        p_author_email: authorEmail || "",
        p_author_token: authorToken,
        p_content: content,
        p_position_x: positionX,
        p_position_y: positionY
      });

      if (error) {
        throw error;
      }

      if (!data) {
        throw new Error("No data returned from database");
      }

      const formattedAnn: Annotation = {
        id: data.id,
        author_name: data.author_name,
        content: data.content,
        position_x: data.position_x,
        position_y: data.position_y,
        resolved: data.resolved || false,
        created_at: data.created_at,
        reply: data.reply,
        reply_at: data.reply_at,
        author_token: data.author_token
      };

      setAnnotationsByImage((prev) => ({
        ...prev,
        [imageId]: [formattedAnn, ...(prev[imageId] || [])],
      }));

      playCommentSound();
      toast.success(t("commentAdded"));
    } catch (error: any) {
      console.error("Error adding annotation:", error);
      toast.error(error?.message || t("errorAddingComment"));
    }
  };

  const handleEditAnnotation = async (annotationId: string, content: string) => {
    try {
      const authorToken = localStorage.getItem("annotation_author_token");
      if (!authorToken) {
        toast.error(t("authorTokenNotFound"));
        return;
      }

      const { error } = await supabase.rpc("update_annotation_with_token", {
        p_annotation_id: annotationId,
        p_author_token: authorToken,
        p_content: content
      });

      if (error) {
        throw error;
      }

      setAnnotationsByImage((prev) => {
        const updated = { ...prev };
        for (const imageId in updated) {
          updated[imageId] = updated[imageId].map((ann) =>
            ann.id === annotationId ? { ...ann, content } : ann
          );
        }
        return updated;
      });

      toast.success(t("commentUpdated"));
    } catch (error: any) {
      console.error("Error updating annotation:", error);
      toast.error(error?.message || t("errorUpdatingComment2"));
    }
  };

  const handleDeleteAnnotation = async (annotationId: string) => {
    try {
      const authorToken = localStorage.getItem("annotation_author_token");
      if (!authorToken) {
        toast.error(t("authorTokenNotFound"));
        return;
      }

      const { error } = await supabase.rpc("delete_annotation_with_token", {
        p_annotation_id: annotationId,
        p_author_token: authorToken
      });

      if (error) {
        throw error;
      }

      setAnnotationsByImage((prev) => {
        const updated = { ...prev };
        for (const imageId in updated) {
          updated[imageId] = updated[imageId].filter((ann) => ann.id !== annotationId);
        }
        return updated;
      });

      toast.success(t("commentDeleted"));
    } catch (error: any) {
      console.error("Error deleting annotation:", error);
      toast.error(error?.message || t("errorDeletingComment"));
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

  if (!project || images.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-subtle flex flex-col items-center justify-center p-6 space-y-4">
        <div className="w-full max-w-4xl">
          <SupabaseSyncHelper />
        </div>
        <Card className="max-w-md w-full">
          <CardHeader>
            <CardTitle>{t("projectNotFound")}</CardTitle>
            <CardDescription>
              {t("projectNotFoundDesc")}
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const currentImage = images[currentImageIndex];
  const currentAnnotations = annotationsByImage[currentImage.id] || [];

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="w-20">
              <LanguageToggle />
            </div>
            <div className="text-center">
              <h1 className="text-2xl font-bold bg-gradient-primary bg-clip-text text-transparent">
                {project.title}
              </h1>
              {project.description && (
                <p className="text-sm text-muted-foreground mt-1">{project.description}</p>
              )}
            </div>
            <div className="w-20 flex justify-end">
              {favorites.size > 0 && (
                <Badge variant="secondary" className="gap-1">
                  <Heart className="h-3 w-3 fill-red-500 text-red-500" />
                  {favorites.size}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-6xl mx-auto">
          {images.length > 1 && favorites.size > 0 && (
            <div className="flex justify-center mb-4">
              <Button
                variant={showOnlyFavorites ? "default" : "outline"}
                size="sm"
                onClick={() => setShowOnlyFavorites(!showOnlyFavorites)}
                className="gap-2"
              >
                <Filter className="h-4 w-4" />
                {showOnlyFavorites ? t("showAll") : `${t("viewFavorites")} (${favorites.size})`}
              </Button>
            </div>
          )}

          {images.length > 1 && (
            <div className="flex items-center justify-center gap-2 mb-6 flex-wrap">
              {(showOnlyFavorites ? images.filter(img => favorites.has(img.id)) : images).map((img, index) => {
                const originalIndex = images.findIndex(i => i.id === img.id);
                const isFavorite = favorites.has(img.id);
                return (
                  <Button
                    key={img.id}
                    variant={currentImageIndex === originalIndex ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCurrentImageIndex(originalIndex)}
                    className="gap-1"
                  >
                    {isFavorite && <Heart className="h-3 w-3 fill-red-500 text-red-500" />}
                    {t("image")} {originalIndex + 1}
                  </Button>
                );
              })}
              <ImageVersionHistory 
                imageId={currentImage.id} 
                imageName={currentImage.image_name}
                currentImageUrl={currentImage.image_url}
                shareToken={shareToken}
                onRestore={fetchProjectData}
                trigger={
                  <Button variant="outline" size="sm" className="gap-2">
                    <History className="h-4 w-4" />
                    {t("viewHistory")}
                  </Button>
                }
              />
            </div>
          )}

          {images.length === 1 && (
            <div className="flex justify-center mb-6">
              <ImageVersionHistory 
                imageId={currentImage.id} 
                imageName={currentImage.image_name}
                currentImageUrl={currentImage.image_url}
                shareToken={shareToken}
                onRestore={fetchProjectData}
                trigger={
                  <Button variant="outline" size="sm" className="gap-2">
                    <History className="h-4 w-4" />
                    {t("viewVersionHistory")}
                  </Button>
                }
              />
            </div>
          )}

          <ImageAnnotator
            image={currentImage}
            annotations={currentAnnotations}
            onAddAnnotation={handleAddAnnotation}
            onApproveImage={handleApproveImage}
            onEditAnnotation={handleEditAnnotation}
            onDeleteAnnotation={handleDeleteAnnotation}
            isFavorite={favorites.has(currentImage.id)}
            onToggleFavorite={handleToggleFavorite}
            secureImageUrl={`${SUPABASE_URL}/functions/v1/serve-watermarked-image?image_id=${currentImage.id}&share_token=${shareToken}`}
          />
        </div>
      </main>
    </div>
  );
};

export default Review;