/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase, safeUpload } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Upload, X, ImageIcon } from "lucide-react";
import { toast } from "sonner";
import { Session } from "@supabase/supabase-js";
import { Slider } from "@/components/ui/slider";
import { compressImage, formatFileSize } from "@/lib/imageCompression";
import { useLanguage } from "@/i18n/LanguageContext";

const NewProject = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [quality, setQuality] = useState([80]);
  const [maxWidth, setMaxWidth] = useState([1920]);
  const [showCompressionSettings, setShowCompressionSettings] = useState(false);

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

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setFiles([...files, ...newFiles]);
      if (newFiles.length > 0 && !showCompressionSettings) {
        setShowCompressionSettings(true);
      }
    }
  };

  const removeFile = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
  };

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setCoverFile(file);
      setCoverPreview(URL.createObjectURL(file));
    }
  };

  const removeCover = () => {
    setCoverFile(null);
    if (coverPreview) {
      URL.revokeObjectURL(coverPreview);
      setCoverPreview(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!session?.user) {
      toast.error(t("needToBeLoggedIn"));
      return;
    }

    if (files.length === 0) {
      toast.error(t("addAtLeastOneImage"));
      return;
    }

    setLoading(true);

    try {
      // Garantir que o perfil do usuário exista para evitar violações de chave estrangeira (FK)
      const userId = session.user.id;
      const userEmail = session.user.email || "";
      const fullName = session.user.user_metadata?.full_name || userEmail.split("@")[0] || "User";

      try {
        const { data: profileCheck } = await supabase
          .from("profiles")
          .select("id")
          .eq("id", userId)
          .maybeSingle();

        if (!profileCheck) {
          console.log("Perfil não encontrado em public.profiles, criando...");
          const { error: profileError } = await supabase
            .from("profiles")
            .insert({
              id: userId,
              full_name: fullName,
              email: userEmail,
            });
          
          if (profileError) {
            console.error("Erro ao criar perfil do usuário:", profileError);
          } else {
            console.log("Perfil criado com sucesso!");
          }
        }
      } catch (profileErr) {
        console.warn("Aviso ao obter/criar perfil do usuário:", profileErr);
      }

      const { data: project, error: projectError } = await supabase
        .from("projects")
        .insert({
          title,
          description,
          user_id: session.user.id,
        })
        .select()
        .single();

      if (projectError) throw projectError;

      let coverImageUrl: string | null = null;
      if (coverFile) {
        const coverCompressed = await compressImage(coverFile, 1200, 85);
        const coverExt = coverFile.name.split(".").pop();
        const coverFileName = `${project.id}/cover.${coverExt}`;

        const { error: coverUploadError } = await safeUpload(
          "project-images",
          coverFileName,
          coverCompressed
        );

        if (coverUploadError) throw coverUploadError;

        const { data: { publicUrl } } = supabase.storage
          .from("project-images")
          .getPublicUrl(coverFileName);

        coverImageUrl = publicUrl;

        await supabase
          .from("projects")
          .update({ cover_image_url: coverImageUrl })
          .eq("id", project.id);
      }

      let totalOriginalSize = 0;
      let totalCompressedSize = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        totalOriginalSize += file.size;

        const compressedFile = await compressImage(file, maxWidth[0], quality[0]);
        totalCompressedSize += compressedFile.size;

        const fileExt = file.name.split(".").pop();
        const privateStoragePath = `${project.id}/${crypto.randomUUID()}.${fileExt}`;

        // Upload to private bucket for security
        const { error: uploadError } = await safeUpload(
          "project-images-private",
          privateStoragePath,
          compressedFile
        );

        if (uploadError) {
          console.error("Private bucket upload failed, falling back to public:", uploadError);
          // Fallback to public bucket if private doesn't exist yet
          const { error: publicUploadError } = await safeUpload(
            "project-images",
            privateStoragePath,
            compressedFile
          );
          
          if (publicUploadError) throw publicUploadError;

          const { data: { publicUrl } } = supabase.storage
            .from("project-images")
            .getPublicUrl(privateStoragePath);

          const { error: imageError } = await supabase
            .from("project_images")
            .insert({
              project_id: project.id,
              image_url: publicUrl,
              image_name: file.name,
              order_index: i,
            });

          if (imageError) throw imageError;
        } else {
          // Private bucket upload succeeded - generate signed URL for owner view
          const { data: signedData } = await supabase.storage
            .from("project-images-private")
            .createSignedUrl(privateStoragePath, 60 * 60 * 24 * 365); // 1 year

          const imageUrl = signedData?.signedUrl || '';

          const { error: imageError } = await supabase
            .from("project_images")
            .insert({
              project_id: project.id,
              image_url: imageUrl,
              image_name: file.name,
              order_index: i,
              private_storage_path: privateStoragePath,
            });

          if (imageError) throw imageError;
        }
      }

      const savedSize = formatFileSize(totalOriginalSize - totalCompressedSize);
      toast.success(t("projectCreatedSaved", { size: savedSize }));
      navigate(`/projects/${project.id}`);
    } catch (error: any) {
      console.error("Erro detalhado ao criar projeto:", error);
      const details = error?.message || error?.error_description || JSON.stringify(error);
      
      const isRelationMissing = details.toLowerCase().includes("relation") && 
                                (details.toLowerCase().includes("not exist") || details.toLowerCase().includes("não existe"));
      
      if (isRelationMissing) {
        toast.error("⚠️ As tabelas do banco de dados não foram encontradas. Você precisa aplicar as migrations no seu Supabase! Execute o comando 'supabase db push' no terminal ou copie os scripts da pasta '/supabase/migrations/' para o painel de SQL Editor do Supabase.", { duration: 10000 });
      } else {
        toast.error(`${t("errorCreatingProject")}: ${details}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-subtle">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm">
        <div className="container mx-auto px-4 py-4">
          <Button
            variant="ghost"
            onClick={() => navigate("/dashboard")}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("back")}
          </Button>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-2xl">
        <Card className="shadow-elegant">
          <CardHeader>
            <CardTitle>{t("createNewProject")}</CardTitle>
            <CardDescription>
              {t("createNewProjectDesc")}
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title">{t("projectTitle")} *</Label>
                <Input
                  id="title"
                  placeholder={t("projectTitlePlaceholder")}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description">{t("description")}</Label>
                <Textarea
                  id="description"
                  placeholder={t("descriptionPlaceholder")}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                />
              </div>

              <div className="space-y-2">
                <Label>{t("projectCover")}</Label>
                {coverPreview ? (
                  <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border">
                    <img
                      src={coverPreview}
                      alt={t("coverPreview")}
                      className="w-full h-full object-cover"
                    />
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={removeCover}
                      className="absolute top-2 right-2"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="border-2 border-dashed border-border rounded-lg p-6 text-center hover:border-primary transition-colors cursor-pointer">
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleCoverChange}
                      className="hidden"
                      id="cover-upload"
                    />
                    <label htmlFor="cover-upload" className="cursor-pointer">
                      <ImageIcon className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-sm text-muted-foreground">
                        {t("clickToAddCover")}
                      </p>
                    </label>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <Label>{t("images")} *</Label>
                <div className="border-2 border-dashed border-border rounded-lg p-8 text-center hover:border-primary transition-colors cursor-pointer">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleFileChange}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground mb-1">
                      {t("clickToAddImages")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("imageFormats")}
                    </p>
                  </label>
                </div>

                {files.length > 0 && (
                  <div className="mt-4 space-y-4">
                    <div className="space-y-2">
                      {files.map((file, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-3 bg-muted rounded-lg"
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <ImageIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                            <span className="text-sm truncate">{file.name}</span>
                            <span className="text-xs text-muted-foreground">
                              ({formatFileSize(file.size)})
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeFile(index)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>

                    {showCompressionSettings && (
                      <Card>
                        <CardHeader>
                          <CardTitle className="text-base">{t("imageOptimization")}</CardTitle>
                          <CardDescription className="text-xs">
                            {t("imageOptimizationDesc")}
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <div className="space-y-2">
                            <Label className="text-sm">{t("quality")} ({quality[0]}%)</Label>
                            <Slider
                              value={quality}
                              onValueChange={setQuality}
                              min={10}
                              max={100}
                              step={5}
                              className="w-full"
                            />
                            <p className="text-xs text-muted-foreground">
                              {t("lowerQualitySmaller")}
                            </p>
                          </div>

                          <div className="space-y-2">
                            <Label className="text-sm">{t("maxWidth")} ({maxWidth[0]}px)</Label>
                            <Slider
                              value={maxWidth}
                              onValueChange={setMaxWidth}
                              min={800}
                              max={3840}
                              step={160}
                              className="w-full"
                            />
                            <p className="text-xs text-muted-foreground">
                              {t("largerWillResize")}
                            </p>
                          </div>
                        </CardContent>
                      </Card>
                    )}
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/dashboard")}
                  className="flex-1"
                >
                  {t("cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={loading || !title || files.length === 0}
                  className="flex-1"
                >
                  {loading ? t("creating") : t("createProject")}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default NewProject;