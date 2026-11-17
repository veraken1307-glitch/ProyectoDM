export const officeKind = (file) => {
  const ext = (file?.original_name || '').split('.').pop().toLowerCase()
  return { docx: 'docx', xlsx: 'xlsx', csv: 'csv', pptx: 'pptx' }[ext] || null
}

export const legacyOffice = (file) => {
  const ext = (file?.original_name || '').split('.').pop().toLowerCase()
  return ['doc', 'xls', 'ppt'].includes(ext)
}
