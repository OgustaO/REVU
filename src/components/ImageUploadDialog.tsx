import { useState, useRef } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Upload, X } from "lucide-react";
import { toast } from "sonner";
import { compressImage, formatFileSize } from "@/lib/imageCompression";

interface ImageUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpload: (file: File) => Promise<void>;
  currentImageUrl?: string;
  title?: string;
  mode?: "replace" | "add";
  multiple?: boolean;
  onUploadMultiple?: (files: File[]) => Promise<void>;
}

export const ImageUploadDialog = ({ 
  open, 
  onOpenChange, 
  onUpload,
  currentImageUrl,
  title = "Fazer Upload de Imagem",
  mode = "replace",
  multiple = false,
  onUploadMultiple
}: ImageUploadDialogProps) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [quality, setQuality] = useState([80]);
  const [maxWidth, setMaxWidth] = useState([1920]);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    if (multiple) {
      const validFiles: File[] = [];
      const urls: string[] = [];
      
      Array.from(files).forEach(file => {
        if (file.type.startsWith('image/')) {
          validFiles.push(file);
          urls.push(URL.createObjectURL(file));
        }
      });

      if (validFiles.length === 0) {
        toast.error("Por favor, selecione arquivos de imagem válidos");
        return;
      }

      setSelectedFiles(validFiles);
      setPreviewUrls(urls);
    } else {
      const file = files[0];
      if (!file.type.startsWith('image/')) {
        toast.error("Por favor, selecione um arquivo de imagem");
        return;
      }

      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const handleUpload = async () => {
    if (multiple && selectedFiles.length > 0 && onUploadMultiple) {
      setIsUploading(true);
      try {
        const compressedFiles = await Promise.all(
          selectedFiles.map(file => compressImage(file, maxWidth[0], quality[0]))
        );
        
        await onUploadMultiple(compressedFiles);
        
        // Clean up
        previewUrls.forEach(url => URL.revokeObjectURL(url));
        setSelectedFiles([]);
        setPreviewUrls([]);
        onOpenChange(false);
        toast.success(`${compressedFiles.length} imagem(ns) adicionada(s) com sucesso!`);
      } catch (error) {
        console.error('Error uploading images:', error);
        toast.error("Erro ao fazer upload das imagens");
      } finally {
        setIsUploading(false);
      }
    } else if (selectedFile) {
      setIsUploading(true);
      try {
        const compressedFile = await compressImage(selectedFile, maxWidth[0], quality[0]);
        
        // Show size reduction info
        const originalSize = formatFileSize(selectedFile.size);
        const compressedSize = formatFileSize(compressedFile.size);
        toast.success(`Imagem otimizada: ${originalSize} → ${compressedSize}`);
        
        await onUpload(compressedFile);
        
        // Clean up
        setSelectedFile(null);
        setPreviewUrl(null);
        onOpenChange(false);
        toast.success(mode === "add" ? "Imagem adicionada com sucesso!" : "Imagem substituída com sucesso!");
      } catch (error) {
        console.error('Error uploading image:', error);
        toast.error("Erro ao fazer upload da imagem");
      } finally {
        setIsUploading(false);
      }
    }
  };

  const handleClose = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
    previewUrls.forEach(url => URL.revokeObjectURL(url));
    setSelectedFile(null);
    setPreviewUrl(null);
    setSelectedFiles([]);
    setPreviewUrls([]);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            Selecione uma nova imagem e ajuste as configurações de otimização
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          {/* Current Image Preview */}
          {currentImageUrl && !previewUrl && (
            <div className="space-y-2">
              <Label>Imagem Atual</Label>
              <img 
                src={currentImageUrl} 
                alt="Current" 
                className="w-full rounded-lg border"
              />
            </div>
          )}

          {/* File Input */}
          <div className="space-y-2">
            <Label>{multiple ? "Selecionar Imagens" : "Selecionar Nova Imagem"}</Label>
            <div className="flex gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
                multiple={multiple}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1"
              >
                <Upload className="h-4 w-4 mr-2" />
                {multiple ? "Escolher Arquivos" : "Escolher Arquivo"}
              </Button>
              {(selectedFile || selectedFiles.length > 0) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setSelectedFile(null);
                    if (previewUrl) {
                      URL.revokeObjectURL(previewUrl);
                      setPreviewUrl(null);
                    }
                    previewUrls.forEach(url => URL.revokeObjectURL(url));
                    setSelectedFiles([]);
                    setPreviewUrls([]);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
            {selectedFile && (
              <p className="text-sm text-muted-foreground">
                {selectedFile.name} ({formatFileSize(selectedFile.size)})
              </p>
            )}
            {selectedFiles.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {selectedFiles.length} arquivo(s) selecionado(s)
              </p>
            )}
          </div>

          {/* Preview */}
          {(previewUrl || previewUrls.length > 0) && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Preview</Label>
                {previewUrl && (
                  <img 
                    src={previewUrl} 
                    alt="Preview" 
                    className="w-full rounded-lg border"
                  />
                )}
                {previewUrls.length > 0 && (
                  <div className="grid grid-cols-2 gap-2">
                    {previewUrls.map((url, index) => (
                      <img 
                        key={index}
                        src={url} 
                        alt={`Preview ${index + 1}`} 
                        className="w-full rounded-lg border"
                      />
                    ))}
                  </div>
                )}
              </div>

              {/* Quality Settings */}
              <div className="space-y-2">
                <Label>Qualidade ({quality[0]}%)</Label>
                <Slider
                  value={quality}
                  onValueChange={setQuality}
                  min={10}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  Menor qualidade = arquivo menor
                </p>
              </div>

              {/* Max Width Settings */}
              <div className="space-y-2">
                <Label>Largura Máxima ({maxWidth[0]}px)</Label>
                <Slider
                  value={maxWidth}
                  onValueChange={setMaxWidth}
                  min={800}
                  max={3840}
                  step={160}
                  className="w-full"
                />
                <p className="text-xs text-muted-foreground">
                  Imagens maiores serão redimensionadas proporcionalmente
                </p>
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              className="flex-1"
              disabled={isUploading}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={handleUpload}
              className="flex-1"
              disabled={multiple ? selectedFiles.length === 0 : !selectedFile || isUploading}
            >
              {isUploading ? "Fazendo Upload..." : mode === "add" ? "Adicionar Imagem(ns)" : "Substituir Imagem"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};