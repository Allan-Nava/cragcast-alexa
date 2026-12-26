'use strict';

/** An OSM name as a voice can read it: no quotes, brackets or slashes. */
const spoken = (name) => name.replace(/["“”«»()[\]]/g, '').replace(/\s*[/|–]\s*|\s+-\s+/g, ', ').replace(/\s+/g, ' ').trim();

module.exports = { spoken };
