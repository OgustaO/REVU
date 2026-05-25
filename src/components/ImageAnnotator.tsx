import { useState, useRef, useEffect } from "react";
import { z } from "zod";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { MessageSquare, CheckCircle2, XCircle, Pencil, Trash2, Heart } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { useLanguage } from "@/i18n/LanguageContext";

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

function formatCommentContent(text: string, width?: number, height?: number): string {
  if (width !== undefined && height !== undefined) {
    return `[box_v1:${width.toFixed(2)},${height.toFixed(2)}]${text}`;
  }
  return text;
}

interface ImageAnnotatorProps {
  image: {
    id: string;
    image_url: string;
    image_name: string;
    approved: boolean;
    approved_at: string | null;
  };
  annotations: Array<{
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
  }>;
  onAddAnnotation: (
    imageId: string,
    authorName: string,
    authorEmail: string,
    content: string,
    positionX: number,
    positionY: number,
    authorToken: string
  ) => Promise<void>;
  onApproveImage: (imageId: string, approved: boolean) => Promise<void>;
  onReplyAnnotation?: (annotationId: string, reply: string) => Promise<void>;
  onEditAnnotation?: (annotationId: string, content: string) => Promise<void>;
  onDeleteAnnotation?: (annotationId: string) => Promise<void>;
  isOwner?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (imageId: string) => Promise<void>;
  secureImageUrl?: string; // URL from edge function with baked-in watermark
}

export const ImageAnnotator = ({ 
  image, 
  annotations, 
  onAddAnnotation, 
  onApproveImage, 
  onReplyAnnotation, 
  onEditAnnotation,
  onDeleteAnnotation,
  isOwner = false,
  isFavorite = false,
  onToggleFavorite,
  secureImageUrl
}: ImageAnnotatorProps) => {
  const { t, language } = useLanguage();
  const [showDialog, setShowDialog] = useState(false);
  const [authorName, setAuthorName] = useState(() => localStorage.getItem("annotation_author_name") || "");
  const [comment, setComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const imageRef = useRef<HTMLDivElement>(null);
  const authorToken = getAuthorToken();
  const [useFallbackUrl, setUseFallbackUrl] = useState(false);

  // Drag selection states
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ x: number; y: number } | null>(null);
  const [selectedBox, setSelectedBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [hoveredAnnotationId, setHoveredAnnotationId] = useState<string | null>(null);

  useEffect(() => {
    setUseFallbackUrl(false);
  }, [image.id]);

  useEffect(() => {
    const handleGlobalContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      toast.error(t("savingImagesDisabled") || "Saving images is disabled on this page.", { id: "saving-disabled-toast" });
    };

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const isMac = navigator.platform.toUpperCase().indexOf('MAC') >= 0;
      const isSave = (isMac ? e.metaKey : e.ctrlKey) && e.key === "s";
      const isPrint = (isMac ? e.metaKey : e.ctrlKey) && e.key === "p";
      const isInspect = (isMac && e.metaKey && e.altKey && e.key === "i") || 
                        (e.ctrlKey && e.shiftKey && e.key === "I") || 
                        e.key === "F12";

      if (isSave || isPrint || isInspect) {
        e.preventDefault();
        toast.error(t("savingImagesDisabled") || "Saving images is disabled on this page.", { id: "saving-disabled-toast" });
      }
    };

    document.addEventListener("contextmenu", handleGlobalContextMenu);
    document.addEventListener("keydown", handleGlobalKeyDown);

    const styleElement = document.createElement("style");
    styleElement.id = "image-protection-styles";
    styleElement.innerHTML = `
      body {
        -webkit-touch-callout: none !important;
        -webkit-user-select: none !important;
        -khtml-user-select: none !important;
        -moz-user-select: none !important;
        -ms-user-select: none !important;
        user-select: none !important;
      }
      img {
        pointer-events: none !important;
        -webkit-touch-callout: none !important;
        -webkit-user-select: none !important;
        -khtml-user-select: none !important;
        -moz-user-select: none !important;
        -ms-user-select: none !important;
        user-select: none !important;
        -webkit-user-drag: none !important;
        -khtml-user-drag: none !important;
        -moz-user-drag: none !important;
        -o-user-drag: none !important;
        user-drag: none !important;
      }
      @media print {
        body { display: none !important; }
        img { display: none !important; }
      }
    `;
    document.head.appendChild(styleElement);

    return () => {
      document.removeEventListener("contextmenu", handleGlobalContextMenu);
      document.removeEventListener("keydown", handleGlobalKeyDown);
      const style = document.getElementById("image-protection-styles");
      if (style) {
        style.remove();
      }
    };
  }, [t]);

  // Input validation schemas (No email required anymore)
  const annotationSchema = z.object({
    author_name: z.string().trim().min(1, t("nameRequired")).max(100),
    content: z.string().trim().min(1, t("yourComment")).max(2000),
  });

  const replySchema = z.string().trim().min(1).max(2000);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!imageRef.current) return;

    if ('button' in e && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('.annotation-pin-trigger') || target.closest('button')) {
      return;
    }

    const rect = imageRef.current.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      if (e.touches.length === 0) return;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const startX = ((clientX - rect.left) / rect.width) * 100;
    const startY = ((clientY - rect.top) / rect.height) * 100;

    setIsDragging(true);
    setDragStart({ x: startX, y: startY });
    setDragCurrent({ x: startX, y: startY });
    setSelectedBox(null);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement> | React.TouchEvent<HTMLDivElement>) => {
    if (!isDragging || !dragStart || !imageRef.current) return;

    const rect = imageRef.current.getBoundingClientRect();
    let clientX = 0;
    let clientY = 0;

    if ('touches' in e) {
      if (e.touches.length === 0) return;
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else {
      clientX = e.clientX;
      clientY = e.clientY;
    }

    const currentX = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const currentY = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));

    setDragCurrent({ x: currentX, y: currentY });
  };

  const handleMouseUp = () => {
    if (!isDragging || !dragStart || !dragCurrent) return;

    setIsDragging(false);

    const x = Math.min(dragStart.x, dragCurrent.x);
    const y = Math.min(dragStart.y, dragCurrent.y);
    const w = Math.abs(dragStart.x - dragCurrent.x);
    const h = Math.abs(dragStart.y - dragCurrent.y);

    const isTiny = w < 2 && h < 2;
    const finalX = isTiny ? Math.max(0, dragStart.x - 2.5) : x;
    const finalY = isTiny ? Math.max(0, dragStart.y - 2.5) : y;
    const finalW = isTiny ? 5 : w;
    const finalH = isTiny ? 5 : h;

    setSelectedBox({
      x: finalX,
      y: finalY,
      w: finalW,
      h: finalH
    });
    setShowDialog(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBox) return;

    const validation = annotationSchema.safeParse({
      author_name: authorName,
      content: comment,
    });

    if (!validation.success) {
      toast.error(validation.error.errors[0].message);
      return;
    }

    setIsSubmitting(true);
    try {
      localStorage.setItem("annotation_author_name", validation.data.author_name);
      const encodedContent = formatCommentContent(validation.data.content, selectedBox.w, selectedBox.h);

      await onAddAnnotation(
        image.id,
        validation.data.author_name,
        "",
        encodedContent,
        selectedBox.x,
        selectedBox.y,
        authorToken
      );

      setShowDialog(false);
      setComment("");
      setSelectedBox(null);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async (annotationId: string) => {
    if (!onEditAnnotation) return;
    
    const validation = replySchema.safeParse(editText);
    if (!validation.success) {
      toast.error(validation.error.errors[0].message);
      return;
    }
    
    const originalAnnotation = annotations.find(a => a.id === annotationId);
    let finalContent = validation.data;
    if (originalAnnotation) {
      const parsedOriginal = parseCommentContent(originalAnnotation.content);
      if (parsedOriginal.width !== undefined && parsedOriginal.height !== undefined) {
        finalContent = formatCommentContent(validation.data, parsedOriginal.width, parsedOriginal.height);
      }
    }

    await onEditAnnotation(annotationId, finalContent);
    setEditingId(null);
    setEditText("");
  };

  const handleDelete = async (annotationId: string) => {
    if (!onDeleteAnnotation) return;
    if (window.confirm(t("confirmDeleteComment"))) {
      await onDeleteAnnotation(annotationId);
    }
  };

  const canModifyAnnotation = (annotation: { author_token?: string | null }) => {
    return annotation.author_token === authorToken;
  };

  const unresolvedAnnotations = annotations.filter((a) => !a.resolved);
  const locale = language === "pt" ? "pt-BR" : "en-US";

  return (
    <div className="space-y-6">
      {/* Favorite Button */}
      {onToggleFavorite && (
        <Button
          variant={isFavorite ? "default" : "outline"}
          size="lg"
          className={`w-full gap-2 ${isFavorite ? "bg-red-500 hover:bg-red-600 text-white" : ""}`}
          onClick={() => onToggleFavorite(image.id)}
        >
          <Heart className={`h-5 w-5 ${isFavorite ? "fill-white" : ""}`} />
          {isFavorite ? t("favorite") : t("markAsFavorite")}
        </Button>
      )}

      {/* Approval Status */}
      {image.approved ? (
        <div className="flex items-center justify-between gap-2 p-4 bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 rounded-lg">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
            <span className="text-sm font-medium text-green-900 dark:text-green-100">
              {t("imageApproved")} {image.approved_at && `${t("on")} ${new Date(image.approved_at).toLocaleDateString(locale)}`}
            </span>
          </div>
          <Button 
            variant="outline"
            size="sm"
            onClick={() => onApproveImage(image.id, false)}
            className="text-destructive hover:text-destructive"
          >
            <XCircle className="h-4 w-4 mr-1" />
            {t("reject")}
          </Button>
        </div>
      ) : image.approved_at ? (
        <div className="flex items-center justify-between gap-2 p-4 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg">
          <div className="flex items-center gap-2">
            <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
            <span className="text-sm font-medium text-red-900 dark:text-red-100">
              {t("imageRejectedOn")} {new Date(image.approved_at).toLocaleDateString(locale)}
            </span>
          </div>
          <Button 
            variant="outline"
            size="sm"
            onClick={() => onApproveImage(image.id, true)}
            className="text-green-600 hover:text-green-600"
          >
            <CheckCircle2 className="h-4 w-4 mr-1" />
            {t("approve")}
          </Button>
        </div>
      ) : (
        <div className="flex gap-2">
          <Button 
            onClick={() => onApproveImage(image.id, true)}
            className="flex-1"
            size="lg"
          >
            <CheckCircle2 className="h-5 w-5 mr-2" />
            {t("approveImage")}
          </Button>
          <Button 
            variant="destructive"
            onClick={() => onApproveImage(image.id, false)}
            size="lg"
          >
            <XCircle className="h-5 w-5 mr-2" />
            {t("reject")}
          </Button>
        </div>
      )}

      <Card className="shadow-elegant">
        <CardContent className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-semibold">{image.image_name}</h3>
            <p className="text-sm text-muted-foreground">
              {t("clickToAddComment") || "Click or drag to highlight an area to comment"}
            </p>
          </div>

          <div
            ref={imageRef}
            className="relative cursor-crosshair rounded-lg overflow-hidden border-2 border-border hover:border-primary transition-colors select-none"
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onTouchStart={handleMouseDown}
            onTouchMove={handleMouseMove}
            onTouchEnd={handleMouseUp}
            onContextMenu={(e) => e.preventDefault()}
          >
            {/* Protective blocker layer to intercept saving but allowing mouse dragging because we bind events to parent wrapper */}
            <div 
              className="absolute inset-0 z-[1] bg-transparent select-none pointer-events-none" 
              onContextMenu={(e) => e.preventDefault()}
              draggable={false}
            />

            {secureImageUrl && !useFallbackUrl ? (
              // Use secure watermarked image from edge function (SVG with embedded watermark)
              <img
                src={secureImageUrl}
                alt={image.image_name}
                className="w-full pointer-events-none select-none"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                style={{ userSelect: 'none', pointerEvents: 'none', WebkitUserDrag: 'none' }}
                onError={() => {
                  console.warn("Secure watermarked image URL failed to load. Falling back to default URL.");
                  setUseFallbackUrl(true);
                }}
              />
            ) : (
              // Fallback for owner view - show original with CSS watermark
              <>
                <img
                  src={image.image_url}
                  alt={image.image_name}
                  className="w-full pointer-events-none select-none"
                  draggable={false}
                  onContextMenu={(e) => e.preventDefault()}
                  style={{ userSelect: 'none', pointerEvents: 'none', WebkitUserDrag: 'none' }}
                />
                {/* Watermark overlay - only shown when not using secure URL */}
                <div className="absolute inset-0 pointer-events-none overflow-hidden select-none z-[1]">
                  <div className="absolute inset-0 flex items-center justify-center" style={{ transform: 'rotate(-30deg)' }}>
                    <div className="grid gap-16" style={{ width: '200%', height: '200%', marginTop: '-25%', marginLeft: '-25%' }}>
                      {Array.from({ length: 8 }).map((_, rowIndex) => (
                        <div key={rowIndex} className="flex gap-16 justify-center">
                          {Array.from({ length: 6 }).map((_, colIndex) => (
                            <span
                              key={colIndex}
                              className="text-2xl font-bold whitespace-nowrap"
                              style={{
                                color: 'rgba(128, 128, 128, 0.15)',
                                textShadow: '0 0 1px rgba(0,0,0,0.1)',
                                letterSpacing: '0.1em',
                              }}
                            >
                              REVU • REVISÃO
                            </span>
                          ))}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Visual Dragging Box Overlay */}
            {isDragging && dragStart && dragCurrent && (
              <div
                className="absolute border-2 border-primary bg-primary/20 pointer-events-none rounded border-dashed z-40"
                style={{
                  left: `${Math.min(dragStart.x, dragCurrent.x)}%`,
                  top: `${Math.min(dragStart.y, dragCurrent.y)}%`,
                  width: `${Math.abs(dragStart.x - dragCurrent.x)}%`,
                  height: `${Math.abs(dragStart.y - dragCurrent.y)}%`,
                }}
              />
            )}

            {/* Unresolved Comment Pin and Box highlights */}
            {unresolvedAnnotations.map((annotation) => {
              const parsed = parseCommentContent(annotation.content);
              const isHovered = hoveredAnnotationId === annotation.id;

              if (parsed.width !== undefined && parsed.height !== undefined) {
                // Rectangular highlight
                return (
                  <div
                    key={annotation.id}
                    className={`absolute border-2 transition-all duration-200 rounded-md cursor-pointer ${
                      isHovered
                        ? "border-primary bg-primary/25 ring-4 ring-primary/30 z-30"
                        : "border-primary/60 bg-primary/5 hover:border-primary hover:bg-primary/15 z-20"
                    }`}
                    style={{
                      left: `${annotation.position_x}%`,
                      top: `${annotation.position_y}%`,
                      width: `${parsed.width}%`,
                      height: `${parsed.height}%`,
                    }}
                    onMouseEnter={() => setHoveredAnnotationId(annotation.id)}
                    onMouseLeave={() => setHoveredAnnotationId(null)}
                  >
                    {/* Tiny visual marker badge on top-left of selection box */}
                    <div className="absolute -top-3.5 -left-3.5 w-7 h-7 rounded-full bg-primary shadow-glow flex items-center justify-center text-primary-foreground text-xs font-semibold select-none z-10 transition-transform hover:scale-110">
                      <MessageSquare className="h-3.5 w-3.5 animate-pulse" />
                    </div>

                    {/* Rich tooltip overlay containing comment text */}
                    {isHovered && (
                      <div className="absolute left-1/2 bottom-[105%] transform -translate-x-1/2 w-64 p-3 bg-card border border-border rounded-lg shadow-elegant pointer-events-none z-40 animate-in fade-in duration-100">
                        <p className="font-semibold text-sm mb-1">{annotation.author_name}</p>
                        <p className="text-[10px] text-muted-foreground mb-2">
                          {new Date(annotation.created_at).toLocaleString(locale)}
                        </p>
                        <p className="text-sm line-clamp-4">{parsed.text}</p>
                        {annotation.reply && (
                          <div className="mt-2 pt-2 border-t border-border bg-muted/20 p-2 rounded-md">
                            <p className="font-semibold text-[10px] text-muted-foreground mb-1">{t("reply") || "Reply"}:</p>
                            <p className="text-sm line-clamp-3">{annotation.reply}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              } else {
                // Point pin pointer
                return (
                  <div
                    key={annotation.id}
                    className={`absolute transform -translate-x-1/2 -translate-y-1/2 transition-all duration-200 cursor-pointer ${
                      isHovered ? "z-30 scale-110" : "z-20"
                    }`}
                    style={{
                      left: `${annotation.position_x}%`,
                      top: `${annotation.position_y}%`,
                    }}
                    onMouseEnter={() => setHoveredAnnotationId(annotation.id)}
                    onMouseLeave={() => setHoveredAnnotationId(null)}
                  >
                    <div className="relative">
                      <div className={`w-8 h-8 rounded-full bg-primary shadow-glow flex items-center justify-center ${isHovered ? "ring-4 ring-primary/30" : "animate-pulse"}`}>
                        <MessageSquare className="h-4 w-4 text-primary-foreground" />
                      </div>

                      {isHovered && (
                        <div className="absolute left-1/2 bottom-[115%] transform -translate-x-1/2 w-64 p-3 bg-card border border-border rounded-lg shadow-elegant pointer-events-none z-40 animate-in fade-in duration-100">
                          <p className="font-semibold text-sm mb-1">{annotation.author_name}</p>
                          <p className="text-[10px] text-muted-foreground mb-2">
                            {new Date(annotation.created_at).toLocaleString(locale)}
                          </p>
                          <p className="text-sm line-clamp-4">{parsed.text}</p>
                          {annotation.reply && (
                            <div className="mt-2 pt-2 border-t border-border bg-muted/20 p-2 rounded-md">
                              <p className="font-semibold text-[10px] text-muted-foreground mb-1">{t("reply") || "Reply"}:</p>
                              <p className="text-sm line-clamp-3">{annotation.reply}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              }
            })}
          </div>
        </CardContent>
      </Card>

      {annotations.length > 0 && (
        <Card className="shadow-elegant">
          <CardContent className="p-6">
            <h4 className="font-semibold mb-4">
              {t("commentsPlural")} ({unresolvedAnnotations.length} {unresolvedAnnotations.length !== 1 ? t("pendingCountPlural") : t("pendingCount")})
            </h4>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {annotations.map((annotation) => {
                const parsed = parseCommentContent(annotation.content);
                const isHovered = hoveredAnnotationId === annotation.id;

                return (
                  <div
                    key={annotation.id}
                    onMouseEnter={() => setHoveredAnnotationId(annotation.id)}
                    onMouseLeave={() => setHoveredAnnotationId(null)}
                    className={`p-4 rounded-lg border transition-all duration-200 ${
                      annotation.resolved
                        ? "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800"
                        : isHovered
                          ? "bg-primary/5 border-primary ring-1 ring-primary/30"
                          : "bg-card border-border hover:bg-muted/30"
                    }`}
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="font-medium text-sm flex items-center gap-2">
                          {annotation.author_name}
                          {parsed.width !== undefined && (
                            <span className="text-[10px] font-mono bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200/50 px-1 py-0.2 rounded">
                              {t("areaSelected") || "Área Marcada"}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {new Date(annotation.created_at).toLocaleString(locale)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {canModifyAnnotation(annotation) && !annotation.resolved && (
                          <>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7"
                              onClick={() => {
                                setEditingId(annotation.id);
                                setEditText(parsed.text);
                              }}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-destructive hover:text-destructive"
                              onClick={() => handleDelete(annotation.id)}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        )}
                        {annotation.resolved && (
                          <div className="flex items-center gap-1 text-green-600 dark:text-green-400">
                            <CheckCircle2 className="h-4 w-4" />
                            <span className="text-xs font-medium">{t("resolved")}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {editingId === annotation.id ? (
                      <div className="space-y-2">
                        <Textarea
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          rows={3}
                          className="text-sm"
                        />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingId(null);
                              setEditText("");
                            }}
                          >
                            {t("cancel")}
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => handleEdit(annotation.id)}
                            disabled={!editText.trim()}
                          >
                            {t("save")}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm mb-3 whitespace-pre-line">{parsed.text}</p>
                    )}
                    
                    {annotation.reply && editingId !== annotation.id && (
                      <div className="mt-3 pt-3 border-t border-border/50 bg-muted/30 -mx-4 -mb-4 px-4 py-3 rounded-b-lg">
                        <p className="font-semibold text-xs text-muted-foreground mb-1">
                          {t("providerReply")}
                        </p>
                        <p className="text-sm whitespace-pre-line">{annotation.reply}</p>
                        {annotation.reply_at && (
                          <p className="text-xs text-muted-foreground mt-1">
                            {new Date(annotation.reply_at).toLocaleString(locale)}
                          </p>
                        )}
                      </div>
                    )}

                    {isOwner && !annotation.resolved && !annotation.reply && editingId !== annotation.id && (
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
                                onClick={async () => {
                                  if (!onReplyAnnotation) return;
                                  const validation = replySchema.safeParse(replyText);
                                  if (!validation.success) {
                                    toast.error(validation.error.errors[0].message);
                                    return;
                                  }
                                  await onReplyAnnotation(annotation.id, validation.data);
                                  setReplyingTo(null);
                                  setReplyText("");
                                }}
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
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("addComment")}</DialogTitle>
            <DialogDescription>
              {t("addCommentDesc") || "Add a note or instruction on the selected highlighting region"}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="author-name">{t("fullName")} *</Label>
              <Input
                id="author-name"
                placeholder={t("yourName")}
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="comment">{t("yourComment")} *</Label>
              <Textarea
                id="comment"
                placeholder={t("yourCommentPlaceholder")}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={4}
                required
              />
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowDialog(false)}
                className="flex-1"
              >
                {t("cancel")}
              </Button>
              <Button type="submit" disabled={isSubmitting} className="flex-1">
                {isSubmitting ? t("sending") : t("addComment")}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};