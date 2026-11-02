import { useId, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

// خلفية متدرجة تملأ العنصر الأب (ضعه أول ابن فيه). from وto لونان.
// الحجم يُقاس بـ onLayout ويُمرَّر رقماً: الأبعاد بالنسبة المئوية كانت تُرسم أصغر من العنصر على أندرويد.
export default function GradientFill({ from, to, vertical = false }) {
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [size, setSize] = useState(null);

  function onLayout(event) {
    const { width, height } = event.nativeEvent.layout;
    setSize((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none" onLayout={onLayout}>
      {size && (
        <Svg width={size.width} height={size.height}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2={vertical ? "0" : "1"} y2="1">
              <Stop offset="0" stopColor={from} />
              <Stop offset="1" stopColor={to} />
            </LinearGradient>
          </Defs>
          <Rect width={size.width} height={size.height} fill={`url(#${id})`} />
        </Svg>
      )}
    </View>
  );
}
