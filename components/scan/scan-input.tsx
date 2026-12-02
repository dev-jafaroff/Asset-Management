"use client";

import { CornerDownLeft, Keyboard } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";

// Next to the camera: a tag typed by hand, or what a USB scanner reads. A
// scanner acts as a keyboard, typing the label and pressing Enter, so both
// arrive the same way, and go where a camera scan goes.
export function ScanInput({ onScan }: { onScan: (text: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState("");

  // With a mouse (a desk), focus right away, so a USB scanner types here.
  // Not on a touch screen, where it would pop the keyboard up.
  useEffect(() => {
    if (window.matchMedia("(pointer: fine)").matches) {
      inputRef.current?.focus();
    }
  }, []);

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const text = value.trim();
        if (!text) return;
        // Cleared at once, ready for the next scan; the result shows
        // under the camera.
        setValue("");
        onScan(text);
      }}
    >
      <InputGroup>
        <InputGroupAddon>
          <Keyboard aria-hidden />
        </InputGroupAddon>
        <InputGroupInput
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          aria-label="Asset tag or scanned label"
          placeholder="Type a tag or use a USB scanner"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          enterKeyHint="go"
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton type="submit" size="icon-xs" aria-label="Find">
            <CornerDownLeft aria-hidden />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
