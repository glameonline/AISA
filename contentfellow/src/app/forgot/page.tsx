import type { Metadata } from "next";
import { Narrow } from "@/components/narrow";
import { ForgotForm } from "@/components/auth-forms";
export const metadata: Metadata = { title: "Reset your password" };
export default function Page() { return <Narrow title="Reset your password" note="We will email you a link that works for one hour."><ForgotForm /></Narrow>; }
