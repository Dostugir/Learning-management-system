/**
 * ============================================================
 * SmartLearn LMS - MySQL Base Model & Query Builder
 * ============================================================
 * 
 * Provides an active model interface and query builder over MySQL XAMPP (MariaDB).
 * Allows all existing controllers and seed scripts to operate seamlessly
 * against real MySQL relational tables in phpMyAdmin without code breakage.
 * 
 * @module config/mysqlModel
 */

const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const slugify = require('slugify');
const { getPool } = require('./mysql');

// Global registry of defined models for relational population
const modelRegistry = {};

/**
 * Generate 24-character hexadecimal UUID format string for primary keys
 * Ensures full compatibility with regexes like /^[0-9a-fA-F]{24}$/
 */
const generateId = () => {
  return crypto.randomBytes(12).toString('hex');
};

/**
 * Document Instance Class representing a row from MySQL
 */
class Document {
  constructor(data = {}, model) {
    this._model = model;
    this._isNew = !data._id;
    this._originalPassword = data.password;
    this._originalTitle = data.title;

    Object.assign(this, data);

    if (!this._id) {
      this._id = generateId();
    }
  }

  get id() {
    return this._id;
  }

  set id(val) {
    this._id = val;
  }

  /**
   * Save changes to MySQL database
   */
  async save() {
    const pool = getPool();
    const model = this._model;

    // Run model-specific pre-save hooks
    if (model.tableName === 'users' && this.password) {
      // Hash password if modified or new
      if (this._isNew || this.password !== this._originalPassword) {
        if (!this.password.startsWith('$2a$') && !this.password.startsWith('$2b$')) {
          const salt = await bcrypt.genSalt(10);
          this.password = await bcrypt.hash(this.password, salt);
          this._originalPassword = this.password;
        }
      }
    }

    if (model.tableName === 'courses' || model.tableName === 'programs') {
      if (!this.slug || (this.title && this.title !== this._originalTitle)) {
        const baseSlug = slugify(this.title || '', { lower: true, strict: true, trim: true }) || this._id;
        let candidateSlug = baseSlug;
        const [existingSlug] = await pool.query(
          `SELECT \`_id\` FROM \`${model.tableName}\` WHERE \`slug\` = ? AND \`_id\` != ? LIMIT 1`,
          [candidateSlug, this._id]
        );
        if (existingSlug.length > 0) {
          candidateSlug = `${baseSlug}-${this._id.slice(-6)}`;
        }
        this.slug = candidateSlug;
        this._originalTitle = this.title;
      }
    }

    const allowedCols = await model._getTableColumns();
    const rowData = model._serialize(this, allowedCols);
    const columns = Object.keys(rowData);

    if (this._isNew) {
      // INSERT
      const colNames = columns.map((c) => `\`${c}\``).join(', ');
      const placeholders = columns.map(() => '?').join(', ');
      const values = columns.map((c) => rowData[c]);

      const sql = `INSERT INTO \`${model.tableName}\` (${colNames}) VALUES (${placeholders})`;
      await pool.query(sql, values);
      this._isNew = false;
    } else {
      // UPDATE
      const setClauses = columns
        .filter((c) => c !== '_id' && c !== 'createdAt')
        .map((c) => `\`${c}\` = ?`)
        .join(', ');
      const values = columns
        .filter((c) => c !== '_id' && c !== 'createdAt')
        .map((c) => rowData[c]);
      values.push(this._id);

      if (setClauses.length > 0) {
        const sql = `UPDATE \`${model.tableName}\` SET ${setClauses}, \`updatedAt\` = CURRENT_TIMESTAMP WHERE \`_id\` = ?`;
        await pool.query(sql, values);
      }
    }

    return this;
  }

  /**
   * Plain object representation
   */
  toObject() {
    const obj = {};
    for (const key of Object.keys(this)) {
      if (!key.startsWith('_')) {
        obj[key] = this[key];
      }
    }
    obj._id = this._id;
    obj.id = this._id;
    return obj;
  }

  toJSON() {
    return this.toObject();
  }

  /**
   * User-specific method: compare password
   */
  async comparePassword(candidatePassword) {
    if (!this.password || !candidatePassword) return false;
    return await bcrypt.compare(candidatePassword, this.password);
  }

  /**
   * User-specific method: generate JWT auth token
   */
  generateAuthToken() {
    return jwt.sign(
      { id: this._id, role: this.role },
      process.env.JWT_SECRET || 'smartlearn_dev_secret_key_change_in_production',
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
  }
}

/**
 * Query Builder Class to chain .sort(), .limit(), .skip(), .select(), .populate()
 */
class QueryBuilder {
  constructor(model, filter = {}, single = false) {
    this.model = model;
    this.filter = filter || {};
    this.single = single;
    this._selectFields = null;
    this._excludeFields = [];
    this._includePassword = false;
    this._sortRules = [];
    this._skip = 0;
    this._limit = null;
    this._populates = [];
    this._lean = false;
  }

  select(fields) {
    if (!fields) return this;

    const parts = typeof fields === 'string' ? fields.trim().split(/\s+/) : fields;
    for (const part of parts) {
      if (part === '+password') {
        this._includePassword = true;
      } else if (part === '-password') {
        this._excludeFields.push('password');
      } else if (part.startsWith('-')) {
        this._excludeFields.push(part.substring(1));
      } else {
        if (!this._selectFields) this._selectFields = [];
        this._selectFields.push(part);
      }
    }
    return this;
  }

  sort(sortObj) {
    if (!sortObj) return this;
    if (typeof sortObj === 'string') {
      const parts = sortObj.split(' ');
      for (const p of parts) {
        if (p.startsWith('-')) {
          this._sortRules.push({ field: p.substring(1), order: 'DESC' });
        } else {
          this._sortRules.push({ field: p, order: 'ASC' });
        }
      }
    } else if (typeof sortObj === 'object') {
      for (const [field, dir] of Object.entries(sortObj)) {
        this._sortRules.push({
          field,
          order: dir === -1 || dir === 'desc' || dir === 'DESC' ? 'DESC' : 'ASC',
        });
      }
    }
    return this;
  }

  skip(n) {
    this._skip = Math.max(0, Number(n) || 0);
    return this;
  }

  limit(n) {
    this._limit = Math.max(0, Number(n) || 0);
    return this;
  }

  populate(pathOrObj, selectFields) {
    if (!pathOrObj) return this;

    if (typeof pathOrObj === 'string') {
      this._populates.push({
        path: pathOrObj,
        select: selectFields,
      });
    } else if (typeof pathOrObj === 'object') {
      this._populates.push({
        path: pathOrObj.path,
        select: pathOrObj.select,
        populate: pathOrObj.populate,
      });
    }
    return this;
  }

  lean() {
    this._lean = true;
    return this;
  }

  getFilter() {
    return this.filter;
  }

  async exec() {
    const pool = getPool();
    const { whereClause, params } = this.model._buildWhere(this.filter);

    let sql = `SELECT * FROM \`${this.model.tableName}\``;
    if (whereClause) {
      sql += ` WHERE ${whereClause}`;
    }

    if (this._sortRules.length > 0) {
      const orderClauses = this._sortRules.map((r) => `\`${r.field}\` ${r.order}`).join(', ');
      sql += ` ORDER BY ${orderClauses}`;
    }

    if (this.single) {
      sql += ` LIMIT 1`;
    } else if (this._limit !== null && this._limit > 0) {
      sql += ` LIMIT ${this._limit} OFFSET ${this._skip}`;
    } else if (this._skip > 0) {
      sql += ` LIMIT 18446744073709551615 OFFSET ${this._skip}`;
    }

    const [rows] = await pool.query(sql, params);

    if (this.single) {
      if (rows.length === 0) return null;
      let doc = this.model._deserialize(rows[0]);
      doc = this._applyFieldFiltering(doc);

      if (this._populates.length > 0) {
        await this._executePopulates([doc], this._populates);
      }

      return this._lean ? doc : new Document(doc, this.model);
    }

    let docs = rows.map((r) => this.model._deserialize(r));
    docs = docs.map((d) => this._applyFieldFiltering(d));

    if (this._populates.length > 0 && docs.length > 0) {
      await this._executePopulates(docs, this._populates);
    }

    return this._lean ? docs : docs.map((d) => new Document(d, this.model));
  }

  _applyFieldFiltering(doc) {
    if (this.model.tableName === 'users') {
      // By default in user model, password is select: false (hidden)
      if (!this._includePassword) {
        delete doc.password;
      }
    }

    for (const f of this._excludeFields) {
      delete doc[f];
    }

    if (this._selectFields && this._selectFields.length > 0) {
      const allowed = new Set(['_id', 'id', ...this._selectFields]);
      for (const k of Object.keys(doc)) {
        if (!allowed.has(k)) {
          delete doc[k];
        }
      }
    }

    return doc;
  }

  async _executePopulates(docs, populates) {
    for (const pop of populates) {
      const { path, select, populate: nestedPop } = pop;
      const refModelName = this.model.relations[path];
      if (!refModelName) continue;

      const RefModel = modelRegistry[refModelName];
      if (!RefModel) continue;

      // Collect target IDs
      const rawIds = docs
        .map((d) => d[path])
        .filter((val) => val && typeof val === 'string' && val.length > 0);
      const uniqueIds = [...new Set(rawIds)];

      if (uniqueIds.length === 0) continue;

      let refQuery = RefModel.find({ _id: { $in: uniqueIds } });
      if (select) {
        refQuery = refQuery.select(select);
      }
      if (nestedPop) {
        refQuery = refQuery.populate(nestedPop);
      }

      const relatedDocs = await refQuery.exec();
      const lookup = new Map();
      relatedDocs.forEach((rd) => {
        const idStr = rd._id ? rd._id.toString() : '';
        lookup.set(idStr, typeof rd.toObject === 'function' ? rd.toObject() : rd);
      });

      // Attach populated objects
      for (const d of docs) {
        const key = d[path] ? d[path].toString() : '';
        if (lookup.has(key)) {
          d[path] = lookup.get(key);
        }
      }
    }
  }

  // Makes the QueryBuilder instance directly awaitable (thenable)
  then(onFulfilled, onRejected) {
    return this.exec().then(onFulfilled, onRejected);
  }

  catch(onRejected) {
    return this.exec().catch(onRejected);
  }
}

/**
 * Base Model Class for MySQL Relational Tables
 */
class BaseModel {
  constructor(tableName, options = {}) {
    this.tableName = tableName;
    this.jsonFields = new Set(options.jsonFields || []);
    this.booleanFields = new Set(options.booleanFields || []);
    this.numericFields = new Set(options.numericFields || []);
    this.relations = options.relations || {};
    this._tableColumns = null;

    modelRegistry[options.modelName || tableName] = this;
  }

  async _getTableColumns() {
    if (this._tableColumns) return this._tableColumns;
    try {
      const pool = getPool();
      const [cols] = await pool.query(`SHOW COLUMNS FROM \`${this.tableName}\``);
      this._tableColumns = new Set(cols.map((c) => c.Field));
      return this._tableColumns;
    } catch {
      return null;
    }
  }

  _serialize(data, allowedCols = null) {
    const row = {};
    for (const [key, value] of Object.entries(data)) {
      if (key.startsWith('_') && key !== '_id') continue;
      if (typeof value === 'function') continue;
      if (allowedCols && !allowedCols.has(key)) continue;

      if (this.jsonFields.has(key)) {
        row[key] = value !== undefined && value !== null ? JSON.stringify(value) : null;
      } else if (this.booleanFields.has(key)) {
        row[key] = value ? 1 : 0;
      } else if (value instanceof Date) {
        row[key] = value.toISOString().slice(0, 19).replace('T', ' ');
      } else if (value === undefined) {
        // skip undefined
      } else {
        row[key] = value;
      }
    }

    if (!row._id) {
      row._id = generateId();
    }
    return row;
  }

  _deserialize(row) {
    if (!row) return null;
    const doc = { ...row };

    for (const jf of this.jsonFields) {
      if (doc[jf]) {
        try {
          doc[jf] = typeof doc[jf] === 'string' ? JSON.parse(doc[jf]) : doc[jf];
        } catch {
          doc[jf] = [];
        }
      } else {
        doc[jf] = [];
      }
    }

    for (const bf of this.booleanFields) {
      if (doc[bf] !== undefined && doc[bf] !== null) {
        doc[bf] = Boolean(doc[bf]);
      }
    }

    for (const nf of this.numericFields) {
      if (doc[nf] !== undefined && doc[nf] !== null) {
        doc[nf] = Number(doc[nf]);
      }
    }

    if (doc.createdAt && !(doc.createdAt instanceof Date)) {
      doc.createdAt = new Date(doc.createdAt);
    }
    if (doc.updatedAt && !(doc.updatedAt instanceof Date)) {
      doc.updatedAt = new Date(doc.updatedAt);
    }

    return doc;
  }

  _buildWhere(filter) {
    if (!filter || Object.keys(filter).length === 0) {
      return { whereClause: '', params: [] };
    }

    const clauses = [];
    const params = [];

    const handleCondition = (key, val) => {
      if (key === '$or' && Array.isArray(val)) {
        const orClauses = [];
        for (const sub of val) {
          const subConds = [];
          for (const [sk, sv] of Object.entries(sub)) {
            if (sv && typeof sv === 'object' && sv.$regex) {
              subConds.push(`\`${sk}\` LIKE ?`);
              params.push(`%${sv.$regex}%`);
            } else {
              subConds.push(`\`${sk}\` = ?`);
              params.push(sv);
            }
          }
          if (subConds.length > 0) {
            orClauses.push(`(${subConds.join(' AND ')})`);
          }
        }
        if (orClauses.length > 0) {
          clauses.push(`(${orClauses.join(' OR ')})`);
        }
        return;
      }

      // SQL needs IS NULL / IS NOT NULL — "= NULL" never matches
      if (val === null) {
        clauses.push(`\`${key}\` IS NULL`);
        return;
      }
      if (val && typeof val === 'object' && Object.prototype.hasOwnProperty.call(val, '$ne') && val.$ne === null) {
        clauses.push(`\`${key}\` IS NOT NULL`);
        return;
      }

      if (val && typeof val === 'object' && val.$in && Array.isArray(val.$in)) {
        if (val.$in.length === 0) {
          clauses.push('1 = 0');
        } else {
          const placeholders = val.$in.map(() => '?').join(', ');
          clauses.push(`\`${key}\` IN (${placeholders})`);
          params.push(...val.$in);
        }
        return;
      }

      if (val && typeof val === 'object' && val.$regex) {
        clauses.push(`\`${key}\` LIKE ?`);
        params.push(`%${val.$regex}%`);
        return;
      }

      if (val && typeof val === 'object' && !Array.isArray(val)) {
        const ops = { $gt: '>', $gte: '>=', $lt: '<', $lte: '<=', $ne: '!=' };
        let matchedOp = false;
        for (const [opKey, sqlOp] of Object.entries(ops)) {
          if (val[opKey] !== undefined) {
            clauses.push(`\`${key}\` ${sqlOp} ?`);
            params.push(val[opKey]);
            matchedOp = true;
          }
        }
        if (matchedOp) return;
      }

      if (this.booleanFields.has(key)) {
        clauses.push(`\`${key}\` = ?`);
        params.push(val ? 1 : 0);
        return;
      }

      clauses.push(`\`${key}\` = ?`);
      params.push(val);
    };

    for (const [k, v] of Object.entries(filter)) {
      handleCondition(k, v);
    }

    return {
      whereClause: clauses.join(' AND '),
      params,
    };
  }

  /**
   * Find records matching filter
   */
  find(filter = {}) {
    return new QueryBuilder(this, filter, false);
  }

  /**
   * Find single record matching filter
   */
  findOne(filter = {}) {
    return new QueryBuilder(this, filter, true);
  }

  /**
   * Find record by _id
   */
  findById(id) {
    if (!id) return new QueryBuilder(this, { _id: '__nonexistent__' }, true);
    return new QueryBuilder(this, { _id: id.toString() }, true);
  }

  /**
   * Create and insert new record(s)
   */
  async create(data) {
    if (Array.isArray(data)) {
      const results = [];
      for (const item of data) {
        const doc = new Document(item, this);
        await doc.save();
        results.push(doc);
      }
      return results;
    }

    const doc = new Document(data, this);
    await doc.save();
    return doc;
  }

  /**
   * Find and update by _id (supports chaining .select())
   */
  findByIdAndUpdate(id, update, options = {}) {
    return this._buildSingleActionQuery(() => this._execFindAndUpdate({ _id: id ? id.toString() : '__nonexistent__' }, update, options));
  }

  /**
   * Find one matching filter and update (supports chaining .select())
   */
  findOneAndUpdate(filter = {}, update = {}, options = {}) {
    return this._buildSingleActionQuery(() => this._execFindAndUpdate(filter, update, options));
  }

  /**
   * Find one matching filter and delete
   */
  async findOneAndDelete(filter = {}) {
    const doc = await this.findOne(filter).exec();
    if (!doc) return null;

    const pool = getPool();
    await pool.query(`DELETE FROM \`${this.tableName}\` WHERE \`_id\` = ?`, [doc._id.toString()]);
    return doc;
  }

  _buildSingleActionQuery(runner) {
    let excludeFields = [];
    let selectFields = null;

    const wrapper = {
      select(fields) {
        if (!fields) return wrapper;
        const parts = typeof fields === 'string' ? fields.trim().split(/\s+/) : fields;
        for (const part of parts) {
          if (part.startsWith('-')) {
            excludeFields.push(part.substring(1));
          } else if (part !== '+password') {
            if (!selectFields) selectFields = [];
            selectFields.push(part);
          }
        }
        return wrapper;
      },
      async exec() {
        const doc = await runner();
        if (!doc) return null;
        for (const f of excludeFields) {
          delete doc[f];
        }
        if (selectFields && selectFields.length > 0) {
          const allowed = new Set(['_id', 'id', ...selectFields]);
          for (const k of Object.keys(doc)) {
            if (!k.startsWith('_') && !allowed.has(k)) {
              delete doc[k];
            }
          }
        }
        return doc;
      },
      then(onFulfilled, onRejected) {
        return wrapper.exec().then(onFulfilled, onRejected);
      },
      catch(onRejected) {
        return wrapper.exec().catch(onRejected);
      },
    };
    return wrapper;
  }

  async _execFindAndUpdate(filter, update, options = {}) {
    const doc = await this.findOne(filter).select('+password').exec();
    if (!doc) return null;

    const patch = { ...update };
    if (patch.$inc) {
      for (const [k, incVal] of Object.entries(patch.$inc)) {
        doc[k] = (Number(doc[k]) || 0) + Number(incVal);
      }
      delete patch.$inc;
    }

    for (const [k, v] of Object.entries(patch)) {
      if (k !== '_id') {
        doc[k] = v;
      }
    }

    await doc.save();
    if (this.tableName === 'users') {
      delete doc.password;
    }
    return options.new === false ? doc : doc;
  }

  /**
   * Find and delete by _id
   */
  async findByIdAndDelete(id) {
    const doc = await this.findById(id).exec();
    if (!doc) return null;

    const pool = getPool();
    await pool.query(`DELETE FROM \`${this.tableName}\` WHERE \`_id\` = ?`, [id.toString()]);
    return doc;
  }

  /**
   * Delete multiple records
   */
  async deleteMany(filter = {}) {
    const pool = getPool();
    const { whereClause, params } = this._buildWhere(filter);

    let sql = `DELETE FROM \`${this.tableName}\``;
    if (whereClause) {
      sql += ` WHERE ${whereClause}`;
    }

    const [result] = await pool.query(sql, params);
    return { deletedCount: result.affectedRows || 0 };
  }

  /**
   * Update multiple records
   */
  async updateMany(filter = {}, update = {}) {
    const pool = getPool();
    const { whereClause, params } = this._buildWhere(filter);

    const setClauses = [];
    const setParams = [];

    for (const [k, v] of Object.entries(update)) {
      if (this.jsonFields.has(k)) {
        setClauses.push(`\`${k}\` = ?`);
        setParams.push(JSON.stringify(v));
      } else if (this.booleanFields.has(k)) {
        setClauses.push(`\`${k}\` = ?`);
        setParams.push(v ? 1 : 0);
      } else {
        setClauses.push(`\`${k}\` = ?`);
        setParams.push(v);
      }
    }

    if (setClauses.length === 0) return { modifiedCount: 0 };

    let sql = `UPDATE \`${this.tableName}\` SET ${setClauses.join(', ')}`;
    if (whereClause) {
      sql += ` WHERE ${whereClause}`;
    }

    const [result] = await pool.query(sql, [...setParams, ...params]);
    return { modifiedCount: result.affectedRows || 0 };
  }

  /**
   * Count documents matching filter
   */
  async countDocuments(filter = {}) {
    const pool = getPool();
    const { whereClause, params } = this._buildWhere(filter);

    let sql = `SELECT COUNT(*) AS count FROM \`${this.tableName}\``;
    if (whereClause) {
      sql += ` WHERE ${whereClause}`;
    }

    const [rows] = await pool.query(sql, params);
    return Number(rows[0].count) || 0;
  }

  /**
   * Execute aggregation pipeline ($match, $group with $sum, $avg)
   */
  async aggregate(pipeline = []) {
    const pool = getPool();
    let matchFilter = {};
    let groupStage = null;

    for (const stage of pipeline) {
      if (stage.$match) {
        matchFilter = { ...matchFilter, ...stage.$match };
      }
      if (stage.$group) {
        groupStage = stage.$group;
      }
    }

    if (!groupStage) {
      return [];
    }

    const { whereClause, params } = this._buildWhere(matchFilter);
    const selectParts = [];

    // Grouping key (e.g. '$user' or '$discussion')
    const rawGroupKey = groupStage._id;
    const groupCol = typeof rawGroupKey === 'string' && rawGroupKey.startsWith('$')
      ? rawGroupKey.substring(1)
      : rawGroupKey;

    selectParts.push(`\`${groupCol}\` AS \`_id\``);

    for (const [alias, agg] of Object.entries(groupStage)) {
      if (alias === '_id') continue;

      if (agg && typeof agg === 'object') {
        if (agg.$sum !== undefined) {
          if (agg.$sum === 1) {
            selectParts.push(`COUNT(*) AS \`${alias}\``);
          } else if (typeof agg.$sum === 'string' && agg.$sum.startsWith('$')) {
            selectParts.push(`SUM(\`${agg.$sum.substring(1)}\`) AS \`${alias}\``);
          } else {
            selectParts.push(`SUM(${Number(agg.$sum)}) AS \`${alias}\``);
          }
        } else if (agg.$avg !== undefined && typeof agg.$avg === 'string' && agg.$avg.startsWith('$')) {
          selectParts.push(`AVG(\`${agg.$avg.substring(1)}\`) AS \`${alias}\``);
        }
      }
    }

    let sql = `SELECT ${selectParts.join(', ')} FROM \`${this.tableName}\``;
    if (whereClause) {
      sql += ` WHERE ${whereClause}`;
    }
    sql += ` GROUP BY \`${groupCol}\``;

    const [rows] = await pool.query(sql, params);
    return rows.map((r) => {
      const item = { ...r };
      for (const [k, v] of Object.entries(item)) {
        if (typeof v === 'string' && !isNaN(Number(v)) && k !== '_id') {
          item[k] = Number(v);
        }
      }
      return item;
    });
  }
}

module.exports = {
  BaseModel,
  Document,
  modelRegistry,
};
