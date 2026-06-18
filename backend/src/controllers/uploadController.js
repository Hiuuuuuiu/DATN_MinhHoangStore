import cloudinary from "../libs/cloudinary.js";

// Tiếp nhận dữ liệu ảnh dạng chuỗi (base64 hoặc URL) để tải lên thư mục lưu trữ trên hệ thống Cloudinary
export const uploadImage = async (req, res) => {
  try {
    const { data, folder = "phone-shop" } = req.body;
    if (!data) return res.status(400).json({ message: "Thiếu dữ liệu ảnh" });

    const result = await cloudinary.uploader.upload(data, {
      folder,
      resource_type: "image",
    });

    return res.status(200).json({
      url: result.secure_url,
      publicId: result.public_id,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return res.status(500).json({ message: "Lỗi upload ảnh" });
  }
};

// Thực hiện định danh và gỡ bỏ hoàn toàn một tệp tin hình ảnh khỏi Cloudinary thông qua định danh publicId
export const deleteImage = async (req, res) => {
  try {
    const { publicId } = req.body;
    if (!publicId) return res.status(400).json({ message: "Thiếu publicId" });

    await cloudinary.uploader.destroy(publicId);
    return res.status(200).json({ message: "Đã xoá ảnh" });
  } catch (err) {
    console.error("Delete error:", err);
    return res.status(500).json({ message: "Lỗi xoá ảnh" });
  }
};