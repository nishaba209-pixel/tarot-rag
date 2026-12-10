"use client";

/**
 * Read the reading out loud with the browser's built-in Web Speech API.
 *
 * It's free and needs no key or server: the voice comes from the visitor's
 * own device (Chrome, Edge, Safari and Firefox all support it). Voices differ
 * between devices, so we pick the nicest English one we can find.
 *
 * We speak ONE PARAGRAPH AT A TIME rather than the whole text at once,
 * because some browsers (notably Chrome) silently stop long utterances after
 * about 15 seconds. It also lets the page highlight the paragraph being read.
 */
import { useCallback, useEffect, useRef, useState } from "react";

/** Voices that tend to sound natural, best first (names vary by device). */
const PREFERRED_VOICES = [
  /natural/i, // Edge's "Microsoft ... Online (Natural)" voices
  /google uk english female/i,
  /google us english/i,
  /samantha|serena|moira|karen|tessa|daniel/i, // Apple voices
];

function pickVoice(): SpeechSynthesisVoice | undefined {
  const english = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("en"));
  for (const pattern of PREFERRED_VOICES) {
    const match = english.find((v) => pattern.test(v.name));
    if (match) return match;
  }
  return english.find((v) => v.default) ?? english[0];
}

export function useReadAloud(paragraphs: string[]) {
  const [supported, setSupported] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | null>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    setSupported(true);
    // Voices load asynchronously in some browsers; asking once warms the list.
    window.speechSynthesis.getVoices();
  }, []);

  const stop = useCallback(() => {
    cancelled.current = true;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    setSpeakingIndex(null);
  }, []);

  const play = useCallback(() => {
    const synth = window.speechSynthesis;
    synth.cancel();
    cancelled.current = false;
    const voice = pickVoice();

    // Queue every paragraph; the browser plays them in order.
    paragraphs.forEach((text, i) => {
      const utterance = new SpeechSynthesisUtterance(text);
      if (voice) utterance.voice = voice;
      utterance.lang = voice?.lang ?? "en-GB";
      utterance.rate = 0.92; // a touch slower: calm, unhurried
      utterance.pitch = 1;
      utterance.onstart = () => !cancelled.current && setSpeakingIndex(i);
      utterance.onend = () => i === paragraphs.length - 1 && setSpeakingIndex(null);
      utterance.onerror = () => setSpeakingIndex(null);
      synth.speak(utterance);
    });
  }, [paragraphs]);

  // Stop talking when the reading changes or the page is left.
  useEffect(() => stop, [paragraphs, stop]);

  return { supported, speaking: speakingIndex !== null, speakingIndex, play, stop };
}
