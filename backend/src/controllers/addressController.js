import Address from "../models/Address.js";

// Lấy danh sách địa chỉ của người dùng hiện tại
export const getMyAddresses = async (req, res) => {
  try {
    const addresses = await Address.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
    return res.status(200).json({ addresses });
  } catch (err) {
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// Tạo mới địa chỉ cho người dùng
export const createAddress = async (req, res) => {
  try {
    const {
      fullName,
      phone,
      province,
      district,
      ward,
      provinceId,
      districtId,
      wardCode,
      detail,
      isDefault,
    } = req.body;

    if (!fullName || !phone || !province || !district || !ward || !detail) {
      return res.status(400).json({ message: "Thiếu thông tin bắt buộc" });
    }

    if (isDefault) {
      await Address.updateMany({ user: req.user._id }, { isDefault: false });
    }

    const count = await Address.countDocuments({ user: req.user._id });

    const address = await Address.create({
      user: req.user._id,
      fullName,
      phone,
      province,
      district,
      ward,
      provinceId,
      districtId,
      wardCode,
      detail,
      isDefault: isDefault || count === 0,
    });

    return res.status(201).json({
      message: "Thêm địa chỉ thành công",
      address,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// Cập nhật thông tin địa chỉ của người dùng
export const updateAddress = async (req, res) => {
  try {
    const address = await Address.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!address) {
      return res.status(404).json({ message: "Không tìm thấy địa chỉ" });
    }

    if (req.body.isDefault) {
      await Address.updateMany(
        { user: req.user._id },
        { isDefault: false }
      );
    }

    const {
      fullName,
      phone,
      province,
      district,
      ward,
      provinceId,
      districtId,
      wardCode,
      detail,
      isDefault,
    } = req.body;

    const safeFields = {
      fullName,
      phone,
      province,
      district,
      ward,
      provinceId,
      districtId,
      wardCode,
      detail,
      isDefault,
    };

    Object.keys(safeFields).forEach(
      (k) => safeFields[k] === undefined && delete safeFields[k]
    );

    Object.assign(address, safeFields);

    await address.save();

    return res.status(200).json({
      message: "Cập nhật thành công",
      address,
    });
  } catch (err) {
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// Xóa địa chỉ của người dùng
export const deleteAddress = async (req, res) => {
  try {
    const address = await Address.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!address) {
      return res.status(404).json({ message: "Không tìm thấy địa chỉ" });
    }

    if (address.isDefault) {
      const next = await Address.findOne({
        user: req.user._id,
      }).sort({ createdAt: -1 });

      if (next) {
        next.isDefault = true;
        await next.save();
      }
    }

    return res.sendStatus(204);
  } catch (err) {
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

// Thiết lập địa chỉ mặc định cho người dùng
export const setDefaultAddress = async (req, res) => {
  try {
    await Address.updateMany(
      { user: req.user._id },
      { isDefault: false }
    );

    const address = await Address.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user._id,
      },
      {
        isDefault: true,
      },
      {
        new: true,
      }
    );

    if (!address) {
      return res.status(404).json({ message: "Không tìm thấy địa chỉ" });
    }

    return res.status(200).json({
      message: "Đã đặt làm mặc định",
      address,
    });
  } catch (err) {
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};