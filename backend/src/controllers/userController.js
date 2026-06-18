// Trả về thông tin chi tiết của người dùng hiện tại đang đăng nhập trong hệ thống từ dữ liệu request
export const authMe = async (req, res) => {
  try {
    return res.status(200).json({ user: req.user });
  } catch (error) {
    console.error("Lỗi khi gọi authMe", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// Cập nhật các thông tin cá nhân cơ bản của tài khoản người dùng hiện tại và trả về dữ liệu mới sau khi lưu
export const updateMe = async (req, res) => {
  try {
    const { displayName, phone, birthday } = req.body;

    const updated = await (await import("../models/User.js")).default.findByIdAndUpdate(
      req.user._id,
      { displayName, phone, birthday },
      { new: true, runValidators: true }
    ).select("-hashedPassword");

    if (!updated) return res.status(404).json({ message: "Không tìm thấy người dùng" });

    return res.status(200).json({ user: updated });
  } catch (error) {
    console.error("Lỗi khi cập nhật thông tin user", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};