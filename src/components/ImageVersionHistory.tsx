/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { History, ChevronLeft, ChevronRight, X, Calendar, Columns2, ArrowLeftRight, RotateCcw } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Toggle } from "@/components/ui/toggle";
import { toast } from "sonner";

interface ImageVersion {
  id: string;
  image_url: string;
  image_name: string;
  replaced_at: string;
  replaced_by: string | null;
}

interface ImageVersionHistoryProps {
  imageId: string;
  imageName: string;
  currentImageUrl?: string;
  shareToken?: string; // Optional: for anonymous access via share token
  trigger?: React.ReactNode;
  onRestore?: () => void; // Callback when image is restored
}

export function ImageVersionHistory({ imageId, imageName, currentImageUrl, shareToken, trigger, onRestore }: ImageVersionHistoryProps) {
  const [open, setOpen] = useState(false);
  const [versions, setVersions] = useState<ImageVersion[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [compareLeftIndex, setCompareLeftIndex] = useState(0);
  const [compareRightIndex, setCompareRightIndex] = useState(1);

  // Create a combined list with current version + history
  const allVersions = currentImageUrl 
    ? [{ id: 'current', image_url: currentImageUrl, image_name: imageName, replaced_at: '', replaced_by: null, isCurrent: true }, ...versions.map(v => ({ ...v, isCurrent: false }))]
    : versions.map(v => ({ ...v, isCurrent: false }));

  useEffect(() => {
    if (open) {
      fetchVersions();
    }
  }, [open, imageId]);

  useEffect(() => {
    // Reset compare indices when versions change
    if (allVersions.length >= 2) {
      setCompareLeftIndex(0);
      setCompareRightIndex(1);
    }
  }, [versions.length, currentImageUrl]);

  const fetchVersions = async () => {
    setLoading(true);
    try {
      let data: ImageVersion[] | null = null;
      let error: any = null;

      if (shareToken) {
        // Use secure RPC function for anonymous access via share token
        const result = await supabase.rpc("get_image_versions_by_share_token", {
          p_share_token: shareToken,
          p_project_image_id: imageId
        });
        data = result.data;
        error = result.error;
      } else {
        // Authenticated user - direct query (RLS will handle authorization)
        const result = await supabase
          .from("project_image_versions")
          .select("*")
          .eq("project_image_id", imageId)
          .order("replaced_at", { ascending: false });
        data = result.data;
        error = result.error;
      }

      if (error) throw error;
      setVersions(data || []);
      setSelectedIndex(0);
    } catch (error) {
      console.error("Error fetching image versions:", error);
    } finally {
      setLoading(false);
    }
  };

  const selectedVersion = allVersions[selectedIndex];
  const canCompare = allVersions.length >= 2;
  const canRestore = selectedVersion && !(selectedVersion as any).isCurrent;

  const handleRestore = async () => {
    if (!selectedVersion || (selectedVersion as any).isCurrent) return;
    
    setRestoring(true);
    try {
      let error: any = null;

      if (shareToken) {
        const result = await supabase.rpc("restore_image_version_with_share_token", {
          p_share_token: shareToken,
          p_image_id: imageId,
          p_version_id: selectedVersion.id
        });
        error = result.error;
      } else {
        const result = await supabase.rpc("restore_image_version", {
          p_image_id: imageId,
          p_version_id: selectedVersion.id
        });
        error = result.error;
      }

      if (error) throw error;

      toast.success("Versão restaurada com sucesso!");
      setOpen(false);
      onRestore?.();
    } catch (error) {
      console.error("Error restoring image version:", error);
      toast.error("Erro ao restaurar versão");
    } finally {
      setRestoring(false);
    }
  };

  return (
    <>
      <div onClick={() => setOpen(true)}>
        {trigger || (
          <Button variant="outline" size="sm" className="gap-2">
            <History className="h-4 w-4" />
            Histórico
          </Button>
        )}
      </div>

      <Dialog open={open} onOpenChange={(isOpen) => {
        setOpen(isOpen);
        if (!isOpen) setCompareMode(false);
      }}>
        <DialogContent className={compareMode ? "max-w-6xl max-h-[90vh]" : "max-w-4xl max-h-[90vh]"}>
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle className="flex items-center gap-2">
                {compareMode ? (
                  <>
                    <Columns2 className="h-5 w-5" />
                    Comparar versões - {imageName}
                  </>
                ) : (
                  <>
                    <History className="h-5 w-5" />
                    Histórico de versões - {imageName}
                  </>
                )}
              </DialogTitle>
              {canCompare && !loading && (
                <Toggle
                  pressed={compareMode}
                  onPressedChange={setCompareMode}
                  aria-label="Toggle comparison mode"
                  className="gap-2"
                >
                  <ArrowLeftRight className="h-4 w-4" />
                  Comparar
                </Toggle>
              )}
            </div>
          </DialogHeader>

          {loading ? (
            <div className="space-y-4">
              <Skeleton className="w-full h-64" />
              <div className="flex gap-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="w-20 h-20" />
                ))}
              </div>
            </div>
          ) : allVersions.length === 0 ? (
            <div className="text-center py-12">
              <History className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                Nenhuma versão anterior encontrada
              </p>
              <p className="text-sm text-muted-foreground mt-2">
                O histórico será salvo quando a imagem for substituída
              </p>
            </div>
          ) : compareMode ? (
            <CompareView
              versions={allVersions}
              leftIndex={compareLeftIndex}
              rightIndex={compareRightIndex}
              onLeftChange={setCompareLeftIndex}
              onRightChange={setCompareRightIndex}
              onImageClick={setFullscreenImage}
            />
          ) : (
            <div className="space-y-4">
              {/* Main Image View */}
              <div className="relative bg-muted rounded-lg overflow-hidden">
                <img
                  src={selectedVersion?.image_url}
                  alt={selectedVersion?.image_name}
                  className="w-full max-h-[50vh] object-contain cursor-zoom-in animate-fade-in"
                  onClick={() => setFullscreenImage(selectedVersion?.image_url || null)}
                />

                {/* Navigation Arrows */}
                {allVersions.length > 1 && (
                  <>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="absolute left-2 top-1/2 -translate-y-1/2 opacity-80 hover:opacity-100"
                      disabled={selectedIndex === allVersions.length - 1}
                      onClick={() => setSelectedIndex(prev => Math.min(prev + 1, allVersions.length - 1))}
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </Button>
                    <Button
                      variant="secondary"
                      size="icon"
                      className="absolute right-2 top-1/2 -translate-y-1/2 opacity-80 hover:opacity-100"
                      disabled={selectedIndex === 0}
                      onClick={() => setSelectedIndex(prev => Math.max(prev - 1, 0))}
                    >
                      <ChevronRight className="h-5 w-5" />
                    </Button>
                  </>
                )}

                {/* Version Info Badge */}
                <div className="absolute bottom-2 left-2 bg-background/90 backdrop-blur-sm px-3 py-1.5 rounded-md text-sm flex items-center gap-2">
                  {(selectedVersion as any)?.isCurrent ? (
                    <span className="text-primary font-medium">Versão atual</span>
                  ) : (
                    <>
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span>
                        Substituída em {new Date(selectedVersion?.replaced_at).toLocaleString("pt-BR")}
                      </span>
                    </>
                  )}
                </div>

                {/* Counter Badge */}
                <div className="absolute bottom-2 right-2 bg-background/90 backdrop-blur-sm px-3 py-1.5 rounded-md text-sm font-medium">
                  {selectedIndex + 1} de {allVersions.length}
                </div>
              </div>

              {/* Restore Button */}
              {canRestore && (
                <Button 
                  onClick={handleRestore} 
                  disabled={restoring}
                  className="w-full gap-2"
                >
                  <RotateCcw className={`h-4 w-4 ${restoring ? 'animate-spin' : ''}`} />
                  {restoring ? "Restaurando..." : "Restaurar esta versão"}
                </Button>
              )}

              {/* Thumbnails */}
              <ScrollArea className="w-full">
                <div className="flex gap-2 pb-2">
                  {allVersions.map((version, index) => (
                    <button
                      key={version.id}
                      onClick={() => setSelectedIndex(index)}
                      className={`relative flex-shrink-0 w-20 h-20 rounded-lg overflow-hidden border-2 transition-all ${
                        index === selectedIndex
                          ? "border-primary ring-2 ring-primary/30"
                          : "border-border hover:border-primary/50"
                      }`}
                    >
                      <img
                        src={version.image_url}
                        alt={`Versão ${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent">
                        <span className="absolute bottom-1 left-1 text-xs text-white font-medium">
                          {(version as any).isCurrent ? "Atual" : `#${allVersions.length - index}`}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Fullscreen Image Modal */}
      {fullscreenImage && (
        <div 
          className="fixed inset-0 z-[100] bg-black/95 flex items-center justify-center animate-fade-in"
          onClick={() => setFullscreenImage(null)}
        >
          <Button
            variant="ghost"
            size="icon"
            className="absolute top-4 right-4 text-white hover:bg-white/20"
            onClick={() => setFullscreenImage(null)}
          >
            <X className="h-6 w-6" />
          </Button>
          <img
            src={fullscreenImage}
            alt="Fullscreen view"
            className="max-w-[95vw] max-h-[95vh] object-contain animate-scale-in"
          />
        </div>
      )}
    </>
  );
}

// Separate component for side-by-side comparison
interface CompareViewProps {
  versions: Array<{
    id: string;
    image_url: string;
    image_name: string;
    replaced_at: string;
    isCurrent?: boolean;
  }>;
  leftIndex: number;
  rightIndex: number;
  onLeftChange: (index: number) => void;
  onRightChange: (index: number) => void;
  onImageClick: (url: string) => void;
}

function CompareView({ versions, leftIndex, rightIndex, onLeftChange, onRightChange, onImageClick }: CompareViewProps) {
  const leftVersion = versions[leftIndex];
  const rightVersion = versions[rightIndex];

  return (
    <div className="space-y-4">
      {/* Side by side images */}
      <div className="grid grid-cols-2 gap-4">
        {/* Left side */}
        <div className="space-y-2">
          <div className="relative bg-muted rounded-lg overflow-hidden aspect-video">
            <img
              src={leftVersion?.image_url}
              alt={leftVersion?.image_name}
              className="w-full h-full object-contain cursor-zoom-in"
              onClick={() => onImageClick(leftVersion?.image_url)}
            />
            <div className="absolute bottom-2 left-2 bg-background/90 backdrop-blur-sm px-3 py-1.5 rounded-md text-xs">
              {leftVersion?.isCurrent ? (
                <span className="text-primary font-medium">Versão atual</span>
              ) : (
                <span>{new Date(leftVersion?.replaced_at).toLocaleDateString("pt-BR")}</span>
              )}
            </div>
          </div>
          <ScrollArea className="w-full">
            <div className="flex gap-2 pb-2">
              {versions.map((version, index) => (
                <button
                  key={`left-${version.id}`}
                  onClick={() => onLeftChange(index)}
                  disabled={index === rightIndex}
                  className={`relative flex-shrink-0 w-16 h-16 rounded-md overflow-hidden border-2 transition-all ${
                    index === leftIndex
                      ? "border-primary ring-2 ring-primary/30"
                      : index === rightIndex
                      ? "border-muted opacity-40 cursor-not-allowed"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <img
                    src={version.image_url}
                    alt={`Versão ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent">
                    <span className="absolute bottom-0.5 left-0.5 text-[10px] text-white font-medium">
                      {version.isCurrent ? "Atual" : `#${versions.length - index}`}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* Right side */}
        <div className="space-y-2">
          <div className="relative bg-muted rounded-lg overflow-hidden aspect-video">
            <img
              src={rightVersion?.image_url}
              alt={rightVersion?.image_name}
              className="w-full h-full object-contain cursor-zoom-in"
              onClick={() => onImageClick(rightVersion?.image_url)}
            />
            <div className="absolute bottom-2 left-2 bg-background/90 backdrop-blur-sm px-3 py-1.5 rounded-md text-xs">
              {rightVersion?.isCurrent ? (
                <span className="text-primary font-medium">Versão atual</span>
              ) : (
                <span>{new Date(rightVersion?.replaced_at).toLocaleDateString("pt-BR")}</span>
              )}
            </div>
          </div>
          <ScrollArea className="w-full">
            <div className="flex gap-2 pb-2">
              {versions.map((version, index) => (
                <button
                  key={`right-${version.id}`}
                  onClick={() => onRightChange(index)}
                  disabled={index === leftIndex}
                  className={`relative flex-shrink-0 w-16 h-16 rounded-md overflow-hidden border-2 transition-all ${
                    index === rightIndex
                      ? "border-primary ring-2 ring-primary/30"
                      : index === leftIndex
                      ? "border-muted opacity-40 cursor-not-allowed"
                      : "border-border hover:border-primary/50"
                  }`}
                >
                  <img
                    src={version.image_url}
                    alt={`Versão ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent">
                    <span className="absolute bottom-0.5 left-0.5 text-[10px] text-white font-medium">
                      {version.isCurrent ? "Atual" : `#${versions.length - index}`}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
