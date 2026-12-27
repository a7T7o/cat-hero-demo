import { RUNTIME_BASELINE } from '../data/runtime-baseline';
import { CARD_TYPES } from './constants';
import type { CardDef, CardTypeId, CatId, EngineConfig } from './types';

/** 类型与定义共用实例校验，未知或超出本次配置份数的实例均不识别。 */
export function getCardType(cardId: string, config: EngineConfig = RUNTIME_BASELINE): CardTypeId | undefined {
  return getCardDef(cardId, config)?.id;
}

export function getCardDef(cardId: string, config: EngineConfig = RUNTIME_BASELINE): CardDef | undefined {
  if (typeof cardId !== 'string') return undefined;
  const match = /^(.*)_([1-9]\d*)$/.exec(cardId);
  if (!match) return undefined;
  const def = config.cards.find(card => card.id === match[1]);
  const copy = Number(match[2]);
  return def && Number.isSafeInteger(copy) && copy <= def.copies ? def : undefined;
}

export function getCardName(cardIdOrType: string, config: EngineConfig = RUNTIME_BASELINE): string {
  const type = CARD_TYPES.includes(cardIdOrType as CardTypeId)
    ? cardIdOrType : getCardType(cardIdOrType, config);
  return config.cards.find(card => card.id === type)?.name ?? '未知卡牌';
}

export function getCatName(catId: CatId, config: EngineConfig = RUNTIME_BASELINE): string {
  return config.cats.find(cat => cat.id === catId)!.name;
}

export function createCardInstances(config: EngineConfig = RUNTIME_BASELINE): string[] {
  return config.cards.flatMap(card => Array.from({ length: card.copies }, (_, i) => `${card.id}_${i + 1}`));
}
