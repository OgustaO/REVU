import { Button } from "@/components/ui/button";
import { useLanguage } from "@/i18n/LanguageContext";

export const LanguageToggle = () => {
  const { language, setLanguage } = useLanguage();

  const toggleLanguage = () => {
    setLanguage(language === "pt" ? "en" : "pt");
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggleLanguage}
      className="font-medium text-xs px-2"
    >
      {language === "pt" ? "EN" : "PT"}
    </Button>
  );
};
