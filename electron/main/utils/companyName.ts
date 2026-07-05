/**
 * 公司名归一化工具
 * 用于岗位-公司自动匹配时的模糊匹配
 */

/**
 * 归一化公司名：去除常见后缀和地名，统一大小写
 * 例："北京字节跳动科技有限公司" → "字节跳动"
 */
export function normalizeCompanyName(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/(有限公司|股份有限公司|科技|集团|控股|有限责任公司|股份有限公司|Inc\.?|Corp\.?|Ltd\.?|LLC)/g, '')
    .replace(/(北京|上海|深圳|广州|杭州|成都|武汉|南京|苏州|重庆|西安|天津)/g, '')
    .trim()
    .toLowerCase();
}

/**
 * 检查两个公司名是否可能是同一家公司
 * 通过归一化后的精确匹配和包含匹配
 */
export function isSameCompany(nameA: string, nameB: string): boolean {
  const normA = normalizeCompanyName(nameA);
  const normB = normalizeCompanyName(nameB);
  if (!normA || !normB) return false;
  if (normA === normB) return true;
  // 归一化后一方包含另一方（如"字节跳动" vs "字节"）
  if (normA.includes(normB) && normB.length >= 2) return true;
  if (normB.includes(normA) && normA.length >= 2) return true;
  return false;
}
