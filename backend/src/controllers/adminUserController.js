import User from "../models/User.js";
import Order from "../models/Order.js";
import bcrypt from "bcrypt";
import cloudinary from "../libs/cloudinary.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { paginate } from "../utils/paginate.js";

// Lấy danh sách người dùng có phân trang và tìm kiếm
export const getUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search, role } = req.query;

  const filter = {};

  if (role) filter.role = role;

  if (search) {
    filter.$or = [
      { username: { $regex: search, $options: "i" } },
      { displayName: { $regex: search, $options: "i" } },
      { email: { $regex: search, $options: "i" } },
    ];
  }

  const { docs: users, total, totalPages } = await paginate(User, filter, {
    page,
    limit,
    select: "-hashedPassword",
  });

  return res.json({
    users,
    total,
    page: Number(page),
    totalPages,
  });
});

// Lấy thông tin chi tiết người dùng và thống kê đơn hàng
export const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select("-hashedPassword");

  if (!user) {
    return res.status(404).json({ message: "Không tìm thấy user" });
  }

  const [stat] = await Order.aggregate([
    {
      $match: {
        user: user._id,
        status: { $nin: ["cancelled"] },
      },
    },
    {
      $group: {
        _id: null,
        totalOrders: { $sum: 1 },
        totalSpent: { $sum: "$total" },
      },
    },
  ]);

  return res.json({
    user,
    stats: stat || {
      totalOrders: 0,
      totalSpent: 0,
    },
  });
});

// Tạo mới tài khoản người dùng
export const createUser = asyncHandler(async (req, res) => {
  const {
    username,
    password,
    email,
    firstName,
    lastName,
    role,
    phone,
  } = req.body;

  if (!username || !password || !email || !firstName || !lastName) {
    return res.status(400).json({
      message: "Thiếu thông tin bắt buộc",
    });
  }

  if (await User.exists({ $or: [{ username }, { email }] })) {
    return res.status(409).json({
      message: "Username hoặc email đã tồn tại",
    });
  }

  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await User.create({
    username,
    hashedPassword,
    email,
    phone,
    displayName: `${firstName} ${lastName}`,
    role: role || "customer",
  });

  const { hashedPassword: _, ...safeUser } = user.toObject();

  return res.status(201).json({
    message: "Tạo user thành công",
    user: safeUser,
  });
});

// Cập nhật vai trò và trạng thái hoạt động của người dùng
export const updateUserRole = asyncHandler(async (req, res) => {
  const { role, isActive } = req.body;

  const update = {};

  if (role !== undefined) {
    update.role = role;
  }

  if (isActive !== undefined) {
    update.isActive = isActive;
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    update,
    { new: true }
  ).select("-hashedPassword");

  if (!user) {
    return res.status(404).json({
      message: "Không tìm thấy user",
    });
  }

  return res.json({
    message: "Cập nhật thành công",
    user,
  });
});

// Đặt lại mật khẩu cho người dùng
export const resetUserPassword = asyncHandler(async (req, res) => {
  const { newPassword } = req.body;

  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({
      message: "Mật khẩu phải ít nhất 6 ký tự",
    });
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { hashedPassword },
    { new: true }
  ).select("-hashedPassword");

  if (!user) {
    return res.status(404).json({
      message: "Không tìm thấy user",
    });
  }

  return res.json({
    message: "Reset mật khẩu thành công",
  });
});

// Cập nhật thông tin cá nhân của người dùng hiện tại
export const updateMyProfile = asyncHandler(async (req, res) => {
  const {
    displayName,
    phone,
    bio,
    avatarUrl,
    avatarId,
    oldAvatarId,
  } = req.body;

  if (oldAvatarId && avatarId && oldAvatarId !== avatarId) {
    try {
      await cloudinary.uploader.destroy(oldAvatarId);
    } catch (err) {
      console.warn(
        "Không thể xoá avatar cũ trên Cloudinary:",
        err.message
      );
    }
  }

  const update = {};

  if (displayName !== undefined) update.displayName = displayName;
  if (phone !== undefined) update.phone = phone;
  if (bio !== undefined) update.bio = bio;
  if (avatarUrl !== undefined) update.avatarUrl = avatarUrl;
  if (avatarId !== undefined) update.avatarId = avatarId;

  const user = await User.findByIdAndUpdate(
    req.user._id,
    update,
    { new: true }
  ).select("-hashedPassword");

  return res.json({
    message: "Cập nhật thành công",
    user,
  });
});

// Thay đổi mật khẩu của người dùng hiện tại
export const changeMyPassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword || newPassword.length < 6) {
    return res.status(400).json({
      message: "Mật khẩu mới phải ít nhất 6 ký tự",
    });
  }

  const user = await User.findById(req.user._id);

  const ok = await bcrypt.compare(
    currentPassword,
    user.hashedPassword
  );

  if (!ok) {
    return res.status(401).json({
      message: "Mật khẩu hiện tại không đúng",
    });
  }

  user.hashedPassword = await bcrypt.hash(newPassword, 10);

  await user.save();

  return res.json({
    message: "Đổi mật khẩu thành công",
  });
});