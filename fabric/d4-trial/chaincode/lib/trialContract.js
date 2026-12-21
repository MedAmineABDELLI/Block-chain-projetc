'use strict';
const { Contract } = require('fabric-contract-api');

const COLL_INTERIM = 'collectionInterimAnalyses';
const COLL_SAP = 'collectionStatPlan';

class TrialContract extends Contract {

  // Les methodes dont le nom commence par _ ne sont pas appelables depuis l'exterieur
  _requireOrg1(ctx) {
    if (ctx.clientIdentity.getMSPID() !== 'Org1MSP') {
      throw new Error('Action reservee au promoteur (Org1MSP)');
    }
  }

  _secondsToIso(ts) {
    return new Date(Number(ts.seconds.toString()) * 1000).toISOString();
  }

  _now(ctx) {
    // Horodatage deterministe : le meme sur tous les peers (jamais Date.now())
    return this._secondsToIso(ctx.stub.getTxTimestamp());
  }

  async _getProtocol(ctx, trialId) {
    const data = await ctx.stub.getState('PROTOCOL_' + trialId);
    if (!data || data.length === 0) {
      throw new Error('Essai inconnu : ' + trialId);
    }
    return JSON.parse(data.toString());
  }

  async _putProtocol(ctx, p) {
    await ctx.stub.putState('PROTOCOL_' + p.trialId, Buffer.from(JSON.stringify(p)));
  }

  _transient(ctx, name) {
    const raw = ctx.stub.getTransient().get(name);
    if (!raw) {
      throw new Error('Champ transient manquant : ' + name);
    }
    return raw;
  }

  // ---------- Cycle de vie public ----------

  async RegisterProtocol(ctx, trialId, protocolHash, primaryEndpoint) {
    this._requireOrg1(ctx);
    if (!protocolHash || !primaryEndpoint) {
      throw new Error('protocolHash et primaryEndpoint sont obligatoires');
    }
    const existing = await ctx.stub.getState('PROTOCOL_' + trialId);
    if (existing && existing.length > 0) {
      throw new Error('Essai deja enregistre : ' + trialId);
    }
    const p = {
      docType: 'protocol', trialId: trialId, version: 1,
      protocolHash: protocolHash, primaryEndpoint: primaryEndpoint,
      status: 'REGISTERED', updatedAt: this._now(ctx)
    };
    await this._putProtocol(ctx, p);
    return JSON.stringify(p);
  }

  async StartRecruiting(ctx, trialId) {
    this._requireOrg1(ctx);
    const p = await this._getProtocol(ctx, trialId);
    if (p.status !== 'REGISTERED') {
      throw new Error('Statut attendu REGISTERED, actuel : ' + p.status);
    }
    p.status = 'RECRUITING';
    p.updatedAt = this._now(ctx);
    await this._putProtocol(ctx, p);
    return JSON.stringify(p);
  }

  async AmendProtocol(ctx, trialId, newProtocolHash, newPrimaryEndpoint) {
    this._requireOrg1(ctx);
    const p = await this._getProtocol(ctx, trialId);
    if (p.status !== 'REGISTERED' && p.status !== 'RECRUITING') {
      throw new Error('Amendement interdit : statut ' + p.status + ' (donnees verrouillees)');
    }
    p.version = p.version + 1;
    p.protocolHash = newProtocolHash;
    p.primaryEndpoint = newPrimaryEndpoint;
    p.updatedAt = this._now(ctx);
    await this._putProtocol(ctx, p);
    return JSON.stringify(p);
  }

  async LockData(ctx, trialId, datasetHash) {
    this._requireOrg1(ctx);
    const p = await this._getProtocol(ctx, trialId);
    if (p.status !== 'RECRUITING') {
      throw new Error('Statut attendu RECRUITING, actuel : ' + p.status);
    }
    const lock = {
      docType: 'dataLock', trialId: trialId,
      datasetHash: datasetHash, lockedAt: this._now(ctx)
    };
    await ctx.stub.putState('LOCK_' + trialId, Buffer.from(JSON.stringify(lock)));
    p.status = 'DATA_LOCKED';
    p.updatedAt = this._now(ctx);
    await this._putProtocol(ctx, p);
    return JSON.stringify(p);
  }

  async PublishResult(ctx, trialId, reportHash, endpointReported) {
    this._requireOrg1(ctx);
    const p = await this._getProtocol(ctx, trialId);
    if (p.status !== 'DATA_LOCKED') {
      throw new Error('Statut attendu DATA_LOCKED, actuel : ' + p.status);
    }
    if (endpointReported !== p.primaryEndpoint) {
      throw new Error('Outcome switching detecte : endpoint publie "' + endpointReported +
        '" different de celui du protocole "' + p.primaryEndpoint + '"');
    }
    const result = {
      docType: 'result', trialId: trialId, reportHash: reportHash,
      endpointReported: endpointReported, publishedAt: this._now(ctx)
    };
    await ctx.stub.putState('RESULT_' + trialId, Buffer.from(JSON.stringify(result)));
    p.status = 'RESULTS_PUBLISHED';
    p.updatedAt = this._now(ctx);
    await this._putProtocol(ctx, p);
    return JSON.stringify(p);
  }

  async ReadProtocol(ctx, trialId) {
    return JSON.stringify(await this._getProtocol(ctx, trialId));
  }

  async GetProtocolHistory(ctx, trialId) {
    const iterator = await ctx.stub.getHistoryForKey('PROTOCOL_' + trialId);
    const history = [];
    let res = await iterator.next();
    while (!res.done) {
      const entry = {
        txId: res.value.txId,
        timestamp: this._secondsToIso(res.value.timestamp),
        isDelete: res.value.isDelete
      };
      if (!res.value.isDelete) {
        entry.value = JSON.parse(res.value.value.toString('utf8'));
      }
      history.push(entry);
      res = await iterator.next();
    }
    await iterator.close();
    return JSON.stringify(history);
  }

  // ---------- Donnees privees ----------

  // Plan d'analyse statistique : collection partagee Org1 + Org2
  async SetStatisticalPlan(ctx, trialId) {
    this._requireOrg1(ctx);
    const p = await this._getProtocol(ctx, trialId);
    if (p.status !== 'REGISTERED' && p.status !== 'RECRUITING') {
      throw new Error('Plan statistique fige : statut ' + p.status);
    }
    await ctx.stub.putPrivateData(COLL_SAP, 'SAP_' + trialId, this._transient(ctx, 'sap'));
  }

  async ReadStatisticalPlan(ctx, trialId) {
    const d = await ctx.stub.getPrivateData(COLL_SAP, 'SAP_' + trialId);
    if (!d || d.length === 0) {
      throw new Error('Plan introuvable');
    }
    return d.toString('utf8');
  }

  async GetStatisticalPlanHash(ctx, trialId) {
    const h = await ctx.stub.getPrivateDataHash(COLL_SAP, 'SAP_' + trialId);
    if (!h || h.length === 0) {
      throw new Error('Aucun hash pour cette cle');
    }
    return Buffer.from(h).toString('hex');
  }

  // Analyses intermediaires : collection reservee a Org1
  async AddInterimAnalysis(ctx, trialId, analysisId) {
    this._requireOrg1(ctx);
    const p = await this._getProtocol(ctx, trialId);
    if (p.status !== 'RECRUITING') {
      throw new Error('Analyse intermediaire possible seulement en RECRUITING, actuel : ' + p.status);
    }
    const key = 'INTERIM_' + trialId + '_' + analysisId;
    await ctx.stub.putPrivateData(COLL_INTERIM, key, this._transient(ctx, 'analysis'));
  }

  async ReadInterimAnalysis(ctx, trialId, analysisId) {
    const key = 'INTERIM_' + trialId + '_' + analysisId;
    const d = await ctx.stub.getPrivateData(COLL_INTERIM, key);
    if (!d || d.length === 0) {
      throw new Error('Analyse introuvable');
    }
    return d.toString('utf8');
  }

  async GetInterimAnalysisHash(ctx, trialId, analysisId) {
    const key = 'INTERIM_' + trialId + '_' + analysisId;
    const h = await ctx.stub.getPrivateDataHash(COLL_INTERIM, key);
    if (!h || h.length === 0) {
      throw new Error('Aucun hash pour cette cle');
    }
    return Buffer.from(h).toString('hex');
  }
}

module.exports = TrialContract;
