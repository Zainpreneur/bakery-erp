"use client";

import * as React from "react";
import { IconMoon, IconSun } from "@tabler/icons-react";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { startThemeTransition } from "@/lib/theme-transition";

export function ThemeToggle() {
  const { setTheme, resolvedTheme } = useTheme();
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  return (
    <Button
      variant="ghost"
      size="icon"
      className="rounded-full"
      onClick={(event) =>
        startThemeTransition(
          () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
          event.nativeEvent
        )
      }
      aria-label="Toggle theme"
    >
      {mounted && resolvedTheme === "dark" ? (
        <IconSun className="size-5" />
      ) : (
        <IconMoon className="size-5" />
      )}
    </Button>
  );
}
