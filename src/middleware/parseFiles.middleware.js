/**
 * Middleware to parse indexed files from `req.files` (from multer's `upload.fields`)
 * into a sparse array and attach it to the request object as `req.filesArray`.
 *
 * This is useful for processing multipart forms where files are sent with indexed field names
 * like `documents[0]`, `documents[1]`, etc.
 */
export const parseIndexedFiles = (req, res, next) => {
  const filesArray = [];
  if (req.files && typeof req.files === 'object' && Object.keys(req.files).length > 0) {
    Object.keys(req.files).forEach((key) => {
      // Extracts the index from field names like 'documents[0]'
      const match = key.match(/\[(\d+)\]/);
      if (match && match[1]) {
        const index = parseInt(match[1], 10);
        filesArray[index] = req.files[key][0];
      }
    });
  }
  req.filesArray = filesArray;
  next();
};