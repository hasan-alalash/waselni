// رابط التتبع خاص بمن أُرسل إليه؛ لا يُفهرس ولا يُرسل عنوانه لمواقع أخرى.
export const metadata = {
  title: "تتبّع رحلة",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function TrackLayout({ children }) {
  return children;
}
