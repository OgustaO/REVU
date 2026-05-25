import { useTheme } from "next-themes";
import { Toaster as Sonner, toast } from "sonner";
import { CheckCircle2, AlertCircle, Info, XCircle } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = "system" } = useTheme();

  return (
    <Sonner
      theme={theme as ToasterProps["theme"]}
      className="toaster group"
      position="top-right"
      expand={true}
      richColors
      closeButton
      toastOptions={{
        duration: 4000,
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-elegant group-[.toaster]:rounded-lg group-[.toaster]:animate-slide-in-right",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground group-[.toast]:shadow-md group-[.toast]:hover:shadow-lg group-[.toast]:transition-all",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground group-[.toast]:hover:bg-muted/80",
          success: "group-[.toaster]:border-[hsl(var(--success))]/30 group-[.toaster]:bg-[hsl(var(--success))]/10",
          error: "group-[.toaster]:border-destructive/30 group-[.toaster]:bg-destructive/10",
          info: "group-[.toaster]:border-primary/30 group-[.toaster]:bg-primary/10",
          warning: "group-[.toaster]:border-[hsl(38_92%_50%)]/30 group-[.toaster]:bg-[hsl(38_92%_50%)]/10",
        },
      }}
      icons={{
        success: <CheckCircle2 className="h-5 w-5 text-[hsl(var(--success))]" />,
        error: <XCircle className="h-5 w-5 text-destructive" />,
        info: <Info className="h-5 w-5 text-primary" />,
        warning: <AlertCircle className="h-5 w-5 text-[hsl(38_92%_50%)]" />,
      }}
      {...props}
    />
  );
};

export { Toaster, toast };
