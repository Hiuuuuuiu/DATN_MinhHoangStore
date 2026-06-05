/**
 * Wrap một async route handler để tự động catch lỗi
 * thay vì viết try/catch ở mọi controller.
 *
 * @param {Function} fn - async (req, res, next) => ...
 */
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch((err) => {
    console.error(err);
    res.status(500).json({ message: "Lỗi hệ thống" });
  });
