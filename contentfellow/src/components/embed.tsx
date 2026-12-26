"use client";
import { useEffect } from "react";
/** Tells the host page how tall the widget is. Only a number is sent. */
export function EmbedSize() { useEffect(() => { const send = () => parent.postMessage({ type: "contentfellow:height", height: Math.ceil(document.body.scrollHeight) }, "*"), o = new ResizeObserver(send); o.observe(document.body); send(); return () => o.disconnect(); }, []); return null; }
