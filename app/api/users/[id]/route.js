import connectDB from "@/app/lib/db";
import User from "@/app/models/User";
import Review from "@/app/models/Review";

export async function GET(request, { params }) {
  try {
    await connectDB();

    const { id } = await params;

    const user = await User.findById(id).select(
      "name city bio profileImage rating totalRides createdAt"
    );

    if (!user) {
      return Response.json(
        { message: "المستخدم غير موجود" },
        { status: 404 }
      );
    }

    const reviews = await Review.find({
      reviewedUser: id,
    })
      .populate("reviewer", "name")
      .populate("ride", "from to date")
      .sort({ createdAt: -1 });
const reviewsCount = reviews.length;
    return Response.json(
      {
        user,
        reviews,
        reviewsCount,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(error);

    return Response.json(
      { message: "حدث خطأ في الخادم" },
      { status: 500 }
    );
  }
}