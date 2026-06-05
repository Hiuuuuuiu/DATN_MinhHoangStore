/**
 * Thực thi query phân trang và trả về cấu trúc chuẩn.
 *
 * @param {object} Model        - Mongoose Model
 * @param {object} filter       - điều kiện lọc
 * @param {object} options
 * @param {number}   options.page
 * @param {number}   options.limit
 * @param {object}   options.sort    - mongoose sort object
 * @param {string}   options.select  - field projection string
 * @param {Array}    options.populate - [{ path, select }] hoặc bỏ trống
 * @returns {{ docs, total, page, totalPages }}
 */
export async function paginate(Model, filter, { page = 1, limit = 20, sort = { createdAt: -1 }, select = "", populate = [] } = {}) {
  page  = Number(page);
  limit = Number(limit);
  const skip = (page - 1) * limit;

  let query = Model.find(filter).sort(sort).skip(skip).limit(limit);
  if (select)   query = query.select(select);
  populate.forEach(({ path, select: sel }) => { query = query.populate(path, sel); });

  const [docs, total] = await Promise.all([query, Model.countDocuments(filter)]);
  return { docs, total, page, totalPages: Math.ceil(total / limit) };
}
