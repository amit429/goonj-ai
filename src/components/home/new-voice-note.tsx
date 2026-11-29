"use client";

import { Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { startVoice } from "@/components/voice/voice-target";

/** Starts the microphone: talk freely and Goonj works out whether it is a question, a brain dump or something else. */
export function NewVoiceNote() {
  return (
    <Button className="h-10 rounded-xl" onClick={() => startVoice()}>
      <Mic /> New voice note
    </Button>
  );
}
