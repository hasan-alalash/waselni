import { Redirect } from "expo-router";
import { useAuth } from "../lib/auth";

// النسخة المثبّتة تفتح على الرابط waselni:/// ، وهو الجذر. الجذر موجود للمسجَّل
// فقط (تبويب الرئيسية)، فللضيف يُحوَّل إلى شاشة الترحيب بدل «Unmatched Route».
export default function NotFound() {
  const { status } = useAuth();
  return <Redirect href={status === "signedIn" ? "/" : "/welcome"} />;
}
