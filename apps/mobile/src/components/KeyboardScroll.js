import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

// ScrollView يرفع الحقل المركَّز فوق لوحة المفاتيح. ScrollView العادي لا يفعل ذلك
// في أندرويد الحديث (الواجهة تمتد خلف لوحة المفاتيح)، فيغطي الحقل ما يكتبه المستخدم.
export default function KeyboardScroll({ bottomOffset = 90, ...props }) {
  return <KeyboardAwareScrollView bottomOffset={bottomOffset} keyboardShouldPersistTaps="handled" {...props} />;
}
