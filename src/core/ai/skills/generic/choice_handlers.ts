import { AiLibrary } from 'core/ai/ai_lib';
import { CardType } from 'core/cards/card';
import { CardMatcher } from 'core/cards/libs/card_matcher';
import { CardColor, CardId } from 'core/cards/libs/card_props';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import { Sanguosha } from 'core/game/engine';
import type { Player } from 'core/player/player';
import { PlayerCardsArea, PlayerId } from 'core/player/player_props';
import type { Room } from 'core/room/room';
import { getCardColor, getCardPoint, getTargetCandidates, sortCardsByValue } from './ai_helpers';

function normalizeSkillName(skillName: string): string {
  let normalized = String(skillName || '').replace(/^[#~]+/, '');
  normalized = normalized.replace(/^s_/, '');
  normalized = normalized.replace(/_(debuff|buff|remover|recorder|handler|resume|clear|sishi|effect)$/, '');
  normalized = normalized.replace(/_(I|II|III|IV|EX)$/i, '');
  return normalized;
}

function triggeredSkills(content: { triggeredBySkills?: string[] }): string[] {
  return (content.triggeredBySkills || []).map(normalizeSkillName);
}

function hasTriggeredSkill(content: { triggeredBySkills?: string[] }, skillName: string): boolean {
  return triggeredSkills(content).includes(normalizeSkillName(skillName));
}

function optionIncludes(options: string[], ...keywords: string[]): string | undefined {
  const normalized = keywords.map(keyword => keyword.toLowerCase());
  return options.find(option => {
    const text = String(option).toLowerCase();
    return normalized.every(keyword => text.includes(keyword));
  });
}

function getPlayerByContentToId(content: { toId?: PlayerId }, room: Room): Player | undefined {
  if (content.toId === undefined) {
    return undefined;
  }
  try {
    return room.getPlayerById(content.toId);
  } catch {
    return undefined;
  }
}

function getRequiredPlayerCount(requiredAmount: number | [number, number] | number[]): { min: number; max: number } {
  if (Array.isArray(requiredAmount)) {
    if (requiredAmount.length >= 2) {
      return { min: requiredAmount[0], max: requiredAmount[1] };
    }
    if (requiredAmount.length === 1) {
      return { min: requiredAmount[0], max: requiredAmount[0] };
    }
    return { min: 0, max: 0 };
  }
  return { min: requiredAmount, max: requiredAmount };
}

function pickPlayers(
  room: Room,
  chooser: Player,
  players: PlayerId[],
  orderedCandidates: Player[],
  min: number,
  max: number,
): PlayerId[] {
  const allowed = new Set(players);
  const picked: PlayerId[] = [];
  for (const candidate of orderedCandidates) {
    if (picked.length >= max) {
      break;
    }
    if (allowed.has(candidate.Id) && !picked.includes(candidate.Id)) {
      picked.push(candidate.Id);
    }
  }
  if (picked.length < min) {
    for (const playerId of players) {
      if (picked.length >= min) {
        break;
      }
      if (!picked.includes(playerId)) {
        picked.push(playerId);
      }
    }
  }
  return picked.slice(0, max);
}

function chooseHighestValueCard(room: Room, cards: CardId[]): CardId | undefined {
  return sortCardsByValue([...cards], room).slice(-1)[0];
}

function chooseCheapestCards(room: Room, cards: CardId[], amount: number): CardId[] {
  return sortCardsByValue([...cards], room).slice(0, amount);
}

function findCardListField(customCardFields: Record<string, CardId[] | number>, aiCards: CardId[]): CardId[] {
  for (const value of Object.values(customCardFields)) {
    if (value instanceof Array && value.some(cardId => aiCards.includes(cardId))) {
      return value;
    }
  }
  for (const value of Object.values(customCardFields)) {
    if (value instanceof Array) {
      return value;
    }
  }
  return [];
}

function findOpponentCardListField(customCardFields: Record<string, CardId[] | number>, aiCards: CardId[]): CardId[] {
  for (const value of Object.values(customCardFields)) {
    if (value instanceof Array && !value.some(cardId => aiCards.includes(cardId))) {
      return value;
    }
  }
  return [];
}

export function handleAskForChoosingOptionsEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForChoosingOptionsEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForChoosingOptionsEvent> | undefined {
  const options = content.options || [];
  if (options.length === 0) {
    return undefined;
  }
  const ai = getPlayerByContentToId(content, room);
  const fromId = content.toId;

  const select = (selectedOption: string | undefined) =>
    selectedOption !== undefined
      ? ({
          fromId,
          selectedOption,
        } as ClientEventFinder<GameEventIdentifiers.AskForChoosingOptionsEvent>)
      : undefined;

  if (hasTriggeredSkill(content, 'gongxin')) {
    return select(optionIncludes(options, 'drop') || optionIncludes(options, 'gongxin:dropcard') || options[0]);
  }
  if (hasTriggeredSkill(content, 'jieyin')) {
    return select(optionIncludes(options, 'move') || options[0]);
  }
  if (hasTriggeredSkill(content, 'yijue')) {
    return select(optionIncludes(options, 'cancel') || options[0]);
  }
  if (hasTriggeredSkill(content, 'rende')) {
    const slashOption =
      optionIncludes(options, 'slash') ||
      options.find(option => ['slash', 'fire_slash', 'thunder_slash'].includes(String(option)));
    if (slashOption && ai && getTargetCandidates(room, ai, 'enemy', { Name: 'rende' } as any).length > 0) {
      return select(slashOption);
    }
    if (ai && ai.isInjured()) {
      const peachOption = optionIncludes(options, 'peach');
      if (peachOption) {
        return select(peachOption);
      }
    }
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'huaiyi') && ai) {
    const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
    const blackCards = handCards.filter(cardId => getCardColor(cardId) === CardColor.Black);
    const redCards = handCards.filter(cardId => getCardColor(cardId) === CardColor.Red);
    const discardBlack =
      blackCards.length < redCards.length ||
      (blackCards.length === redCards.length &&
        blackCards.reduce((sum: number, cardId) => sum + AiLibrary.getCardValueofCard(cardId).value, 0) <=
          redCards.reduce((sum: number, cardId) => sum + AiLibrary.getCardValueofCard(cardId).value, 0));
    const blackOption = optionIncludes(options, 'black');
    const redOption = optionIncludes(options, 'red');
    return select(discardBlack ? blackOption || options[0] : redOption || options[0]);
  }
  if (hasTriggeredSkill(content, 'jilve') && ai) {
    const hasCards = ai.getPlayerCards().length > 0;
    if (hasCards) {
      const zhihengOption = options.find(option => String(option) === 'zhiheng' || String(option).includes('zhiheng'));
      if (zhihengOption) {
        return select(zhihengOption);
      }
    } else {
      const wanshaOption = options.find(option => String(option) === 'wansha' || String(option).includes('wansha'));
      if (wanshaOption) {
        return select(wanshaOption);
      }
    }
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'jueyan')) {
    const shield = optionIncludes(options, 'shield');
    const precious = optionIncludes(options, 'precious');
    const weapon = optionIncludes(options, 'weapon');
    const ride = optionIncludes(options, 'ride');
    return select(shield || precious || weapon || ride || options[0]);
  }
  if (hasTriggeredSkill(content, 'qimou') && ai) {
    const numericOptions = options
      .map(option => ({ option, value: parseInt(String(option), 10) }))
      .filter(entry => !Number.isNaN(entry.value));
    const safeOptions = numericOptions.filter(entry => entry.value < ai.Hp);
    if (safeOptions.length > 0) {
      safeOptions.sort((a, b) => b.value - a.value);
      return select(safeOptions[0].option);
    }
    if (numericOptions.length > 0) {
      numericOptions.sort((a, b) => a.value - b.value);
      return select(numericOptions[0].option);
    }
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'yeyan')) {
    const pointOptions = options
      .filter(option => !String(option).toLowerCase().includes('cancel'))
      .map(option => {
        const match = String(option).match(/\d+/);
        return { option, point: match ? parseInt(match[0], 10) : 0 };
      });
    if (pointOptions.length > 0) {
      pointOptions.sort((a, b) => b.point - a.point);
      return select(pointOptions[0].option);
    }
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'zunwei') && ai) {
    const recover = optionIncludes(options, 'recover');
    const hand = optionIncludes(options, 'hand');
    const equip = optionIncludes(options, 'equip');
    if (ai.Hp <= 2 && recover) {
      return select(recover);
    }
    return select(hand || equip || recover || options[0]);
  }
  if (hasTriggeredSkill(content, 'wengua')) {
    const yes = options.find(option => String(option).toLowerCase() === 'yes');
    if (yes && options.length === 2) {
      return select(yes);
    }
    return select(optionIncludes(options, 'top') || options[0]);
  }
  if (hasTriggeredSkill(content, 'yinghun')) {
    const optionOne = optionIncludes(options, 'option-one');
    const optionTwo = optionIncludes(options, 'option-two');
    return select(optionOne || optionTwo || options[0]);
  }
  if (hasTriggeredSkill(content, 'tianxiang')) {
    const optionOne = optionIncludes(options, 'option-one');
    return select(optionOne || options[0]);
  }
  if (hasTriggeredSkill(content, 'fanjian') && ai) {
    const loseHpOption = options.find(option => {
      const text = String(option).toLowerCase();
      return text.includes('lose') && text.includes('hp');
    });
    if (loseHpOption && ai.Hp > 1) {
      return select(loseHpOption);
    }
    return select(options.find(option => option !== loseHpOption) || options[0]);
  }
  if (hasTriggeredSkill(content, 'sanyao')) {
    const hpUsed = !!room.getFlag<boolean>(content.toId, 'SanYao_MostHp');
    const handUsed = !!room.getFlag<boolean>(content.toId, 'SanYao_MostHandNum');
    const hpOption = optionIncludes(options, 'hp');
    const handOption = optionIncludes(options, 'hand');
    if (!hpUsed && hpOption && !handUsed && handOption) {
      return select(handOption || hpOption);
    }
    if (!hpUsed && hpOption) {
      return select(hpOption);
    }
    if (!handUsed && handOption) {
      return select(handOption);
    }
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'tiansuan')) {
    const upOption = optionIncludes(options, 'upup') || optionIncludes(options, 'up');
    return select(upOption || options[0]);
  }
  if (hasTriggeredSkill(content, 'feijun')) {
    const hand = optionIncludes(options, 'hand');
    return select(hand || options[0]);
  }
  if (hasTriggeredSkill(content, 'jujian')) {
    const recover = optionIncludes(options, 'recover');
    const draw = optionIncludes(options, 'draw');
    const restore =
      optionIncludes(options, 'restore') || optionIncludes(options, 'reset') || optionIncludes(options, 'turn');
    if (ai && ai.isInjured() && recover) {
      return select(recover);
    }
    if (ai && (!ai.isFaceUp() || ai.ChainLocked) && restore) {
      return select(restore);
    }
    return select(draw || recover || restore || options[0]);
  }
  if (hasTriggeredSkill(content, 'yijiao')) {
    const numericOptions = options
      .map(option => ({ option, value: parseInt(String(option), 10) }))
      .filter(entry => !Number.isNaN(entry.value));
    if (numericOptions.length > 0) {
      numericOptions.sort((a, b) => b.value - a.value);
      return select(numericOptions[0].option);
    }
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'wengua') || hasTriggeredSkill(content, 'shoufu')) {
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'liji')) {
    return select(options.find(option => String(option).toLowerCase().includes('recover')) || options[0]);
  }
  if (hasTriggeredSkill(content, 'liuli')) {
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'xuanhuo')) {
    const attack = optionIncludes(options, 'xuanhuo:attack');
    if (attack) {
      return select(attack);
    }
    const slash = options.find(option => ['slash', 'fire_slash', 'thunder_slash'].includes(String(option)));
    if (slash) {
      return select(slash);
    }
    const give = optionIncludes(options, 'xuanhuo:give');
    return select(give || options[0]);
  }
  if (hasTriggeredSkill(content, 'pindi')) {
    const discard = optionIncludes(options, 'discard');
    return select(discard || options[0]);
  }
  if (hasTriggeredSkill(content, 'decade_shejian')) {
    const damage = optionIncludes(options, 'damage');
    return select(damage || options[0]);
  }
  if (hasTriggeredSkill(content, 'zhi_qiai')) {
    const o = options[0];
    return select(o);
  }
  if (hasTriggeredSkill(content, 'qiaoshuo')) {
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'qizhengxiangsheng')) {
    return select(options.find(option => String(option) === 'qibing') || options[0]);
  }
  if (hasTriggeredSkill(content, 'yanzhu')) {
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'yuce')) {
    return select(options[0]);
  }
  if (hasTriggeredSkill(content, 'jiangchi') && ai) {
    const hasSlash = ai
      .getCardIds(PlayerCardsArea.HandArea)
      .some(cardId => Sanguosha.getCardById(cardId).GeneralName === 'slash');
    const hasEnemy = AiLibrary.sortEnemiesByRole(room, ai).length > 0;
    const canDrop = ai.getPlayerCards().some(cardId => room.canDropCard(ai.Id, cardId));
    const dropOption = optionIncludes(options, 'drop');
    const draw2Option = optionIncludes(options, 'draw2');
    const draw1Option = optionIncludes(options, 'draw1');
    if (hasSlash && hasEnemy && canDrop && dropOption) {
      return select(dropOption);
    }
    if (!hasSlash && draw2Option) {
      return select(draw2Option);
    }
    return select(draw1Option || draw2Option || options[0]);
  }
  if (hasTriggeredSkill(content, 'jizhi')) {
    return select(optionIncludes(options, 'keep') || options[options.length - 1]);
  }
  if (hasTriggeredSkill(content, 'qinxue') && ai) {
    if (ai.isInjured()) {
      return select(optionIncludes(options, 'recover') || options[0]);
    }
    return select(optionIncludes(options, 'draw') || options[0]);
  }
  if (hasTriggeredSkill(content, 'luoyi')) {
    return select(optionIncludes(options, 'obtain') || options[0]);
  }
  if (hasTriggeredSkill(content, 'shuangxiong') || hasTriggeredSkill(content, '#shuangxiong')) {
    return select(optionIncludes(options, 'yes') || options[0]);
  }
  if (hasTriggeredSkill(content, 'fubi')) {
    return select(optionIncludes(options, 'option-one') || options[0]);
  }
  if (hasTriggeredSkill(content, 'duliang')) {
    return select(optionIncludes(options, 'basic') || options[0]);
  }
  if (hasTriggeredSkill(content, 'kuizhu')) {
    return select(optionIncludes(options, 'draw') || options[0]);
  }
  if (hasTriggeredSkill(content, 'zhanyuan')) {
    return select(optionIncludes(options, 'yes') || options[0]);
  }
  if (hasTriggeredSkill(content, 'moukui')) {
    const discard = options.find(option => String(option).includes('discard'));
    const draw = options.find(option => String(option).includes('draw'));
    if (discard && ai && ai.getPlayerCards().length >= 2) {
      return select(discard);
    }
    return select(draw || options[0]);
  }
  if (hasTriggeredSkill(content, 'sheyan')) {
    const text = JSON.stringify(content.conversation || '');
    if (/taoyuanjieyi|wugufengdeng/i.test(text)) {
      return { fromId, selectedOption: undefined } as any;
    }
    const reduce = optionIncludes(options, 'reduce');
    if (reduce) {
      return select(reduce);
    }
    return select(optionIncludes(options, 'add') || options[0]);
  }
  if (hasTriggeredSkill(content, 'guzheng')) {
    return select(optionIncludes(options, 'yes') || options[0]);
  }
  if (hasTriggeredSkill(content, 'jilei')) {
    const basic = optionIncludes(options, 'basic');
    return select(basic || options[0]);
  }
  return undefined;
}

export function handleAskForChoosingPlayerEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForChoosingPlayerEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForChoosingPlayerEvent> | undefined {
  if (!content.players || content.players.length === 0) {
    return undefined;
  }
  const chooser = getPlayerByContentToId(content, room);
  if (!chooser) {
    return undefined;
  }
  const required = getRequiredPlayerCount(content.requiredAmount as any);
  const players = content.players.map(playerId => room.getPlayerById(playerId)).filter(Boolean);
  const fromId = content.toId;

  const result = (selectedPlayers: PlayerId[]) =>
    ({
      fromId,
      selectedPlayers,
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingPlayerEvent>);

  const friends = AiLibrary.sortFriendsFromWeakToStrong(room, chooser);
  const enemies = AiLibrary.sortEnemiesByRole(room, chooser);
  const friendlyOrder = [chooser, ...friends];
  const handCount = (player: Player) => player.getCardIds(PlayerCardsArea.HandArea).length;

  if (hasTriggeredSkill(content, 'biaozhao')) {
    const maxHand = Math.min(5, Math.max(...room.AlivePlayers.map(handCount)));
    const ordered = [chooser, ...friends]
      .filter(player => content.players.includes(player.Id))
      .sort((a, b) => {
        const score = (player: Player) =>
          (player.Hp < player.MaxHp ? 10 : 0) +
          (player.MaxHp - player.Hp) * 2 +
          (maxHand - Math.min(maxHand, handCount(player)));
        return score(b) - score(a);
      });
    const chosen = pickPlayers(room, chooser, content.players, ordered, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'zhiwei')) {
    const ordered = [...friends].sort((a, b) => handCount(b) - handCount(a) || b.MaxHp - a.MaxHp || b.Hp - a.Hp);
    const chosen = pickPlayers(room, chooser, content.players, ordered, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'zongkui')) {
    const ordered = [
      ...enemies.filter(enemy => content.players.includes(enemy.Id)),
      ...friends.filter(friend => content.players.includes(friend.Id)),
      ...players.filter(player => !enemies.includes(player) && !friends.includes(player)),
    ];
    const chosen = pickPlayers(room, chooser, content.players, ordered, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'pve_classic_lianzhen') || hasTriggeredSkill(content, 'lianzhen')) {
    const ordered = [
      ...friends.sort((a, b) => handCount(b) - handCount(a) || b.MaxHp - a.MaxHp),
      ...enemies.sort((a, b) => handCount(b) - handCount(a)),
    ];
    const chosen = pickPlayers(room, chooser, content.players, ordered, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'qingzhong')) {
    const text = JSON.stringify(content.conversation || '');
    if (/do you want/i.test(text)) {
      return result([]);
    }
    const ordered = [chooser, ...friends, ...enemies];
    const chosen = pickPlayers(room, chooser, content.players, ordered, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'qiaoshuo')) {
    const text = JSON.stringify(content.conversation || '');
    const ordered = /reduce|remove|减少/i.test(text) ? friendlyOrder : [...enemies];
    const chosen = pickPlayers(room, chooser, content.players, ordered, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'sheyan')) {
    const ordered = [chooser, ...friends, ...enemies];
    const chosen = pickPlayers(room, chooser, content.players, ordered, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  const supportSkills = [
    'jijie',
    'jianyan',
    'duoji',
    'kuangbi',
    'zhiyan',
    'jianyu',
    'lianying',
    'xingxue',
    'lizhan',
    'xiangshu',
    'xuewei',
    'huituo',
    'zhongzuo',
    'jieming',
    'fubi',
    'xunyi',
    'yingyuan',
    'qingjian',
    'xunxian',
    'mou_jieyue',
    'guanwei',
    'zhi_shanxi',
    'jiexun',
    'liexian',
    'hexian',
    'yinbing',
    'mouli',
    'zengdao',
    'wuyuan',
    'xianzhou',
    'hongyi',
    'anguo',
    'zhanyuan',
  ];
  const enemySkills = [
    'rendejian',
    'rendejian',
    'quhu',
    'mingce',
    'jianzhan',
    'kuangfu',
    'feijun',
    'mizhao',
    'sanyao',
    'xuehen',
    'wergua',
    'wurong',
    'zhafu',
    'duodao',
    'juece',
    'qinguo',
    'zhennan',
    'binghuo',
    'lulve',
    'langxi',
    'yongjin_move',
    'huaiyi',
    'xuanfeng',
    'std_xuanfeng',
    'quji',
    'wulie',
    'dangzai',
    'shuimeng',
    'caique',
    'cuiKe',
    'qiangzhi',
    'zuoxing',
  ];
  if (triggeredSkills(content).some(skillName => supportSkills.includes(skillName))) {
    const chosen = pickPlayers(room, chooser, content.players, friendlyOrder, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (triggeredSkills(content).some(skillName => enemySkills.includes(skillName))) {
    const max = hasTriggeredSkill(content, 'huaiyi') && chooser.Hp > 1 ? Math.min(required.max, 2) : required.max;
    const chosen = pickPlayers(room, chooser, content.players, [...enemies], required.min, max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'mizhao')) {
    const enemiesWithLowCard = [...enemies].sort((a, b) => {
      const maxA = Math.max(0, ...a.getCardIds(PlayerCardsArea.HandArea).map(cardId => getCardPoint(cardId)));
      const maxB = Math.max(0, ...b.getCardIds(PlayerCardsArea.HandArea).map(cardId => getCardPoint(cardId)));
      return maxA - maxB;
    });
    const chosen = pickPlayers(room, chooser, content.players, enemiesWithLowCard, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'xuehen')) {
    const sorted = [...enemies].sort((a, b) => a.Hp - b.Hp);
    const chosen = pickPlayers(room, chooser, content.players, sorted, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'tiansuan')) {
    const text = JSON.stringify(content.conversation || '') + JSON.stringify(content);
    const isBad = /downdown|tiansuan:down|tiansuan:mid/i.test(text) && !/upup|tiansuan:up([^p]|$)/i.test(text);
    const ordered = isBad ? enemies : friendlyOrder;
    const chosen = pickPlayers(room, chooser, content.players, ordered, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'huaiyi')) {
    const chosen = pickPlayers(room, chooser, content.players, [...enemies], required.min, Math.min(required.max, 2));
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'zhenwei')) {
    const chosen = pickPlayers(room, chooser, content.players, [...enemies], required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (hasTriggeredSkill(content, 'yajiao')) {
    const text = JSON.stringify(content.conversation || '');
    const sameType = /obtain|获得/i.test(text);
    const ordered = sameType ? friendlyOrder : [...enemies];
    const chosen = pickPlayers(room, chooser, content.players, ordered, required.min, required.max);
    if (chosen.length > 0) {
      return result(chosen);
    }
  }
  if (triggeredSkills(content).length === 0) {
    const text = JSON.stringify(content.conversation || '');
    if (/fire slash|火杀/i.test(text)) {
      const chosen = pickPlayers(room, chooser, content.players, [...enemies], required.min, required.max);
      if (chosen.length > 0) {
        return result(chosen);
      }
    }
  }
  return undefined;
}

export function handleAskForChoosingCardEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent> | undefined {
  const ai = getPlayerByContentToId(content, room);
  if (!ai) {
    return undefined;
  }
  const { cardIds, amount, cardMatcher, toId, customCardFields } = content as any;
  const maxAmount = amount || 1;
  if (hasTriggeredSkill(content, 'qixing') && customCardFields) {
    const allCards = Object.values(customCardFields).reduce<CardId[]>(
      (cards, value) => (value instanceof Array ? cards.concat(value) : cards),
      [],
    );
    const matcher = cardMatcher ? new CardMatcher(cardMatcher) : undefined;
    const filtered = matcher
      ? allCards.filter(cardId => {
          try {
            return matcher.match(Sanguosha.getCardById(cardId));
          } catch {
            return false;
          }
        })
      : allCards;
    const selected = sortCardsByValue([...new Set(filtered)], room)
      .reverse()
      .slice(0, maxAmount);
    return {
      fromId: toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  if (hasTriggeredSkill(content, 'xingzuo') && customCardFields) {
    const allCards = Object.values(customCardFields).reduce<CardId[]>(
      (cards, value) => (value instanceof Array ? cards.concat(value) : cards),
      [],
    );
    const selected = sortCardsByValue([...new Set(allCards)], room).slice(0, maxAmount);
    return {
      fromId: toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  if (cardIds === undefined || !(cardIds instanceof Array) || cardIds.length === 0) {
    return undefined;
  }
  if (hasTriggeredSkill(content, 'shuangxiong') || hasTriggeredSkill(content, '#shuangxiong')) {
    const selected = chooseHighestValueCard(room, cardIds);
    return {
      fromId: toId,
      selectedCards: selected !== undefined ? [selected] : [cardIds[0]],
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  if (hasTriggeredSkill(content, 'gongxin')) {
    const matcher = cardMatcher ? new CardMatcher(cardMatcher) : undefined;
    const matchingCards = matcher ? cardIds.filter(cardId => matcher.match(Sanguosha.getCardById(cardId))) : cardIds;
    if (matchingCards.length === 0) {
      return {
        fromId: toId,
        selectedCards: undefined,
      } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
    }
    const selected = chooseHighestValueCard(room, matchingCards);
    return {
      fromId: toId,
      selectedCards: selected !== undefined ? [selected] : undefined,
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  if (hasTriggeredSkill(content, 'zhaoxin')) {
    const selected = chooseCheapestCards(room, cardIds, maxAmount);
    return {
      fromId: toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  if (hasTriggeredSkill(content, 'hanzhan')) {
    const selected = chooseHighestValueCard(room, cardIds);
    return {
      fromId: toId,
      selectedCards: selected !== undefined ? [selected] : undefined,
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  if (hasTriggeredSkill(content, 'huaiyi')) {
    const selected = chooseCheapestCards(room, cardIds, maxAmount);
    return {
      fromId: toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  if (
    hasTriggeredSkill(content, 'feijun') ||
    hasTriggeredSkill(content, 'zhafu') ||
    hasTriggeredSkill(content, 'shuaiyan')
  ) {
    const selected = chooseCheapestCards(room, cardIds, maxAmount);
    return {
      fromId: toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  return undefined;
}

export function handleAskForCardDisplayEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForCardDisplayEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForCardDisplayEvent> | undefined {
  const ai = getPlayerByContentToId(content, room);
  if (!ai || !hasTriggeredSkill(content, 'yijue')) {
    return undefined;
  }
  const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
  const redCards = handCards.filter(cardId => getCardColor(cardId) === CardColor.Red);
  const chosen =
    redCards.length > 0
      ? chooseCheapestCards(room, redCards, content.cardAmount || 1)
      : chooseCheapestCards(room, handCards, content.cardAmount || 1);
  return {
    fromId: content.toId,
    selectedCards: chosen,
  } as ClientEventFinder<GameEventIdentifiers.AskForCardDisplayEvent>;
}

export function handleAskForPlaceCardsInDileEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForPlaceCardsInDileEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForPlaceCardsInDileEvent> | undefined {
  const skillNames = triggeredSkills(content);
  if (!skillNames.includes('guanxing') && !skillNames.includes('xunxun')) {
    return undefined;
  }
  const sorted = sortCardsByValue([...content.cardIds], room).reverse();
  if (skillNames.includes('xunxun')) {
    const topCount = content.bottom || 2;
    return {
      fromId: content.toId,
      top: sorted.slice(topCount),
      bottom: sorted.slice(0, topCount),
    } as ClientEventFinder<GameEventIdentifiers.AskForPlaceCardsInDileEvent>;
  }
  const topCount = Math.min(content.top || sorted.length, 2);
  return {
    fromId: content.toId,
    top: sorted.slice(0, topCount),
    bottom: sorted.slice(topCount),
  } as ClientEventFinder<GameEventIdentifiers.AskForPlaceCardsInDileEvent>;
}

export function handleAskForPinDianCardEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForPinDianCardEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForPinDianCardEvent> | undefined {
  const ai = getPlayerByContentToId(content, room);
  if (!ai) {
    return undefined;
  }
  const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
  if (handCards.length === 0) {
    return undefined;
  }
  const sorted = [...handCards].sort((a, b) => getCardPoint(b) - getCardPoint(a));
  return {
    fromId: content.toId,
    pindianCard: sorted[0],
  } as ClientEventFinder<GameEventIdentifiers.AskForPinDianCardEvent>;
}

export function handleAskForContinuouslyChoosingCardEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForContinuouslyChoosingCardEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForContinuouslyChoosingCardEvent> | undefined {
  const selectedIds = new Set((content.selected || []).map(node => node.card));
  const available = (content.cardIds || []).filter(cardId => !selectedIds.has(cardId));
  if (available.length === 0) {
    return undefined;
  }
  const sorted = sortCardsByValue(available, room);
  const selectedCard = hasTriggeredSkill(content, 'guzheng') ? sorted[0] : sorted[sorted.length - 1];
  return {
    fromId: content.toId,
    selectedCard,
  } as ClientEventFinder<GameEventIdentifiers.AskForContinuouslyChoosingCardEvent>;
}

function getCardsFromAreas(player: Player, areas: PlayerCardsArea[]): CardId[] {
  const cards: CardId[] = [];
  for (const area of areas || []) {
    if (area === PlayerCardsArea.OutsideArea) {
      for (const outsideCards of Object.values(player.getOutsideAreaCards())) {
        cards.push(...(outsideCards as CardId[]));
      }
    } else {
      try {
        cards.push(...player.getCardIds(area));
      } catch {
        // ignore unavailable areas
      }
    }
  }
  return Array.from(new Set(cards));
}

export function handleAskForCardEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForCardEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForCardEvent> | undefined {
  const ai = getPlayerByContentToId(content, room);
  if (!ai) {
    return undefined;
  }
  const skills: string[] = triggeredSkills(content as any);
  if (skills.includes('cuijian')) {
    const areas: PlayerCardsArea[] = (content as any).fromArea || [PlayerCardsArea.HandArea, PlayerCardsArea.EquipArea];
    const matcher = (content as any).cardMatcher ? new CardMatcher((content as any).cardMatcher) : undefined;
    const candidates = getCardsFromAreas(ai, areas).filter(card => {
      if (!matcher) {
        return true;
      }
      try {
        return matcher.match(Sanguosha.getCardById(card));
      } catch {
        return false;
      }
    });
    const amount = content.cardAmount || 1;
    const selected = chooseCheapestCards(room, candidates, amount);
    return {
      fromId: content.toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
  }
  if (skills.includes('sidi')) {
    const areas: PlayerCardsArea[] = (content as any).fromArea || [];
    if (areas.includes(PlayerCardsArea.OutsideArea)) {
      const target = room.CurrentPhasePlayer || room.CurrentPlayer;
      if (target && target.Id !== ai.Id && AiLibrary.areTheyFriendly(ai, target, room.Info.gameMode)) {
        return {
          fromId: content.toId,
          selectedCards: [],
        } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
      }
      const outsideCards = getCardsFromAreas(ai, [PlayerCardsArea.OutsideArea]);
      if (outsideCards.length > 0 && target) {
        const targetHand = target.getCardIds(PlayerCardsArea.HandArea);
        const redCount = targetHand.filter(card => getCardColor(card) === CardColor.Red).length;
        const blackCount = targetHand.length - redCount;
        const preferredColor = redCount >= blackCount ? CardColor.Red : CardColor.Black;
        const matched = outsideCards.find(card => {
          try {
            return Sanguosha.getCardById(card).Color === preferredColor;
          } catch {
            return false;
          }
        });
        const selected = matched !== undefined ? matched : chooseCheapestCards(room, outsideCards, 1)[0];
        return {
          fromId: content.toId,
          selectedCards: selected !== undefined ? [selected] : [],
        } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
      }
      return {
        fromId: content.toId,
        selectedCards: [],
      } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
    }
    const matcher = (content as any).cardMatcher ? new CardMatcher((content as any).cardMatcher) : undefined;
    const handCards = ai.getCardIds(PlayerCardsArea.HandArea).filter(cardId => {
      try {
        const card = Sanguosha.getCardById(cardId);
        return !card.is(CardType.Basic) && (!matcher || matcher.match(card));
      } catch {
        return false;
      }
    });
    const selected = chooseCheapestCards(room, handCards, content.cardAmount || 1);
    return {
      fromId: content.toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
  }
  if (skills.includes('jilve')) {
    const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
    const equips = ai.getCardIds(PlayerCardsArea.EquipArea);
    const cards = handCards.length > 0 ? handCards : equips;
    return {
      fromId: content.toId,
      selectedCards: cards,
    } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
  }
  if (skills.includes('lihun')) {
    const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
    const equips = ai.getCardIds(PlayerCardsArea.EquipArea);
    const cards = chooseCheapestCards(room, [...handCards, ...equips], content.cardAmount || 1);
    return {
      fromId: content.toId,
      selectedCards: cards,
    } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
  }
  if (skills.includes('zhafu')) {
    const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
    const card = chooseHighestValueCard(room, handCards) || handCards[0];
    return {
      fromId: content.toId,
      selectedCards: card !== undefined ? [card] : [],
    } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
  }
  if (skills.includes('kongsheng') || skills.includes('xingxue') || skills.includes('qixing')) {
    const cardMatcher = (content as any).cardMatcher;
    const matcher = cardMatcher ? new CardMatcher(cardMatcher) : undefined;
    const cards = [...ai.getPlayerCards()].filter(card => {
      try {
        return matcher ? matcher.match(Sanguosha.getCardById(card)) : true;
      } catch {
        return true;
      }
    });
    const selected = chooseCheapestCards(room, cards, content.cardAmount || 1);
    return {
      fromId: content.toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
  }
  if (skills.includes('jushou')) {
    const handCards = ai.getCardIds(PlayerCardsArea.HandArea);
    const cardMatcher = (content as any).cardMatcher;
    const matcher = cardMatcher ? new CardMatcher(cardMatcher) : undefined;
    const usableCards = handCards.filter(card => {
      try {
        return matcher ? matcher.match(Sanguosha.getCardById(card)) : true;
      } catch {
        return false;
      }
    });
    const equipCard = usableCards.find(card => Sanguosha.getCardById(card).is(CardType.Equip));
    const selected = equipCard !== undefined ? equipCard : chooseCheapestCards(room, usableCards, 1)[0];
    return {
      fromId: content.toId,
      selectedCards: selected !== undefined ? [selected] : [],
    } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
  }
  if (skills.includes('shenshi')) {
    const selected = chooseCheapestCards(room, ai.getCardIds(PlayerCardsArea.HandArea), content.cardAmount || 1);
    return {
      fromId: content.toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
  }
  if (
    skills.includes('feijun') ||
    skills.includes('shuaiyan') ||
    skills.includes('cuijian') ||
    skills.includes('panshi')
  ) {
    const amount = content.cardAmount || (content.cardAmountRange ? content.cardAmountRange[0] : 1) || 1;
    const areas: PlayerCardsArea[] = (content as any).fromArea || [PlayerCardsArea.HandArea, PlayerCardsArea.EquipArea];
    const cards: CardId[] = [];
    for (const area of areas) {
      try {
        cards.push(...ai.getCardIds(area));
      } catch {
        // ignore invalid area
      }
    }
    const selected = chooseCheapestCards(room, cards, amount);
    return {
      fromId: content.toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
  }
  const areas: PlayerCardsArea[] | undefined = (content as any).fromArea;
  if (areas && areas.length > 0) {
    const amount = content.cardAmount || (content.cardAmountRange ? content.cardAmountRange[0] : 1) || 1;
    const matcher = (content as any).cardMatcher ? new CardMatcher((content as any).cardMatcher) : undefined;
    const candidates = getCardsFromAreas(ai, areas).filter(card => {
      if (!matcher) {
        return true;
      }
      try {
        return matcher.match(Sanguosha.getCardById(card));
      } catch {
        return false;
      }
    });
    const selected = chooseCheapestCards(room, candidates, amount);
    if (selected.length > 0) {
      return {
        fromId: content.toId,
        selectedCards: selected,
      } as ClientEventFinder<GameEventIdentifiers.AskForCardEvent>;
    }
  }
  return undefined;
}

export function handleAskForChoosingCardWithConditionsEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForChoosingCardWithConditionsEvent> | undefined {
  const customCardFields = content.customCardFields || {};
  if (hasTriggeredSkill(content, 'fenglve')) {
    const amount = (content as any).amount;
    const maxAmount = Array.isArray(amount) ? amount[0] : amount || 2;
    const judgeCards = (customCardFields[PlayerCardsArea.JudgeArea] as CardId[] | undefined) || [];
    const otherCards = Object.entries(customCardFields).reduce<CardId[]>((cards, [key, value]) => {
      if (Number(key) === PlayerCardsArea.JudgeArea || !(value instanceof Array)) {
        return cards;
      }
      return cards.concat(value);
    }, []);
    const selected = [
      ...judgeCards.slice(0, maxAmount),
      ...chooseCheapestCards(room, otherCards, Math.max(0, maxAmount - judgeCards.length)),
    ].slice(0, maxAmount);
    return {
      fromId: content.toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>;
  }
  if (!hasTriggeredSkill(content, 'poxi')) {
    return undefined;
  }
  const ai = room.CurrentPlayer;
  const handCards = ai.getCardIds(PlayerCardsArea.HandArea).filter(card => room.canDropCard(ai.Id, card));
  const myField = findCardListField(customCardFields, ai.getCardIds(PlayerCardsArea.HandArea));
  const enemyField = findOpponentCardListField(customCardFields, ai.getCardIds(PlayerCardsArea.HandArea));

  const pickDistinctSuits = (cards: CardId[], count: number): CardId[] => {
    const picked: CardId[] = [];
    const suits = new Set<number>();
    for (const card of sortCardsByValue(cards, room)) {
      const suit = Sanguosha.getCardById(card).Suit;
      if (suits.has(suit)) {
        continue;
      }
      suits.add(suit);
      picked.push(card);
      if (picked.length >= count) {
        break;
      }
    }
    return picked;
  };

  const ownSelectable = myField.filter(card => handCards.includes(card));
  if (ownSelectable.length >= 4) {
    const cards = pickDistinctSuits(ownSelectable, 4);
    if (cards.length === 4) {
      return {
        fromId: ai.Id,
        selectedCards: cards,
      } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>;
    }
  }
  if (ai.isInjured() && ownSelectable.length >= 3) {
    const cards = pickDistinctSuits(ownSelectable, 3);
    if (cards.length === 3) {
      return {
        fromId: ai.Id,
        selectedCards: cards,
      } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>;
    }
  }
  const enemySelectable = enemyField.filter(card => room.canDropCard(ai.Id, card));
  if (ownSelectable.length >= 2 && enemySelectable.length >= 2) {
    const ownCards = pickDistinctSuits(ownSelectable, 2);
    const enemyCards = pickDistinctSuits(
      enemySelectable.filter(
        card => !ownCards.some(own => Sanguosha.getCardById(own).Suit === Sanguosha.getCardById(card).Suit),
      ),
      2,
    );
    if (ownCards.length === 2 && enemyCards.length >= 1) {
      return {
        fromId: ai.Id,
        selectedCards: [...ownCards, ...enemyCards].slice(0, 4),
      } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>;
    }
  }
  return {
    fromId: ai.Id,
    selectedCards: undefined,
  } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>;
}

export function handleAskForChoosingCardFromPlayerEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForChoosingCardFromPlayerEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForChoosingCardFromPlayerEvent> | undefined {
  const ai = (() => {
    try {
      return room.getPlayerById(content.fromId);
    } catch {
      return undefined;
    }
  })();
  if (!ai) {
    return undefined;
  }
  if (hasTriggeredSkill(content, 'gongxin')) {
    return undefined;
  }
  if (hasTriggeredSkill(content, 'kuangfu')) {
    // Choose the most valuable equipment card to discard
    const equipOptions = content.options[PlayerCardsArea.EquipArea];
    if (equipOptions instanceof Array && equipOptions.length > 0) {
      let target: Player | undefined;
      try {
        target = room.getPlayerById(content.toId);
      } catch {
        target = undefined;
      }
      const selected = target
        ? AiLibrary.sortTargetEquipsInDefense(room, ai, target)[0] || equipOptions[0]
        : chooseHighestValueCard(room, equipOptions);
      return {
        fromId: content.fromId,
        selectedCard: selected,
        fromArea: PlayerCardsArea.EquipArea,
        selectedCardIndex: undefined,
      } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardFromPlayerEvent>;
    }
  }
  if (hasTriggeredSkill(content, 'jujian')) {
    return undefined;
  }
  return undefined;
}

export function handleAskForChoosingCardWithConditionsEventFallback(
  content: ServerEventFinder<GameEventIdentifiers.AskForChoosingCardWithConditionsEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForChoosingCardWithConditionsEvent> | undefined {
  return handleAskForChoosingCardWithConditionsEvent(content, room);
}

export function handleAskForCardUseEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForCardUseEvent>,
  room: Room,
  availableCards: CardId[],
): ClientEventFinder<GameEventIdentifiers.AskForCardUseEvent> | undefined {
  if (availableCards.length === 0) {
    return undefined;
  }
  if (hasTriggeredSkill(content, 'luanwu')) {
    const cardId = sortCardsByValue(availableCards, room)[0];
    return {
      fromId: content.toId,
      cardId,
      toIds: content.scopedTargets,
    } as ClientEventFinder<GameEventIdentifiers.AskForCardUseEvent>;
  }
  return undefined;
}

export function handleAskForCardResponseEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForCardResponseEvent>,
  room: Room,
  availableCards: CardId[],
): ClientEventFinder<GameEventIdentifiers.AskForCardResponseEvent> | undefined {
  if (availableCards.length === 0) {
    return undefined;
  }
  if (
    hasTriggeredSkill(content, 'wusheng') ||
    hasTriggeredSkill(content, 'longdan') ||
    hasTriggeredSkill(content, 'qingguo') ||
    hasTriggeredSkill(content, 'jijiu')
  ) {
    return undefined;
  }
  return undefined;
}

export function handleAskForChoosingOptionsFallback(
  content: ServerEventFinder<GameEventIdentifiers.AskForChoosingOptionsEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForChoosingOptionsEvent> | undefined {
  const options = content.options || [];
  if (options.some(option => String(option).startsWith('qieting:'))) {
    const ai = getPlayerByContentToId(content, room);
    if (!ai) {
      return undefined;
    }
    const source = room.CurrentPhasePlayer || room.CurrentPlayer;
    let sourceIsFriendly = true;
    if (source && source.Id !== ai.Id) {
      try {
        sourceIsFriendly = AiLibrary.areTheyFriendly(ai, source, room.Info.gameMode);
      } catch {
        sourceIsFriendly = true;
      }
    }
    const preferredOptions = sourceIsFriendly ? ['qieting:draw'] : ['qieting:prey', 'qieting:move', 'qieting:draw'];
    for (const preferred of preferredOptions) {
      const option = options.find(o => String(o) === preferred);
      if (option) {
        return {
          fromId: content.toId,
          selectedOption: option,
        };
      }
    }
    return {
      fromId: content.toId,
      selectedOption: options[0],
    };
  }
  if (options.some(option => String(option).startsWith('jigong:draw'))) {
    const ai = getPlayerByContentToId(content, room);
    if (!ai) {
      return undefined;
    }
    const playableCards = (() => {
      try {
        return AiLibrary.findAvailableCardsToUse(room, ai);
      } catch {
        return [] as CardId[];
      }
    })();
    const damagingCards = playableCards.filter(cardId => {
      try {
        return ['slash', 'fire_slash', 'thunder_slash', 'duel', 'fire_attack', 'nanmanruqing', 'wanjianqifa'].includes(
          Sanguosha.getCardById(cardId).GeneralName,
        );
      } catch {
        return false;
      }
    });
    if (damagingCards.length === 0) {
      return {
        fromId: content.toId,
        selectedOption: undefined,
      } as any;
    }
    const desiredDraw = ai.isInjured() ? 1 : Math.min(3, Math.max(1, damagingCards.length));
    const option =
      options.find(o => String(o) === `jigong:draw${desiredDraw}`) || options[options.length - 1] || options[0];
    return {
      fromId: content.toId,
      selectedOption: option,
    };
  }
  const text = JSON.stringify(content.conversation || '');
  const select = (selectedOption: string | undefined) =>
    selectedOption !== undefined
      ? ({
          fromId: content.toId,
          selectedOption,
        } as ClientEventFinder<GameEventIdentifiers.AskForChoosingOptionsEvent>)
      : undefined;

  if (/dinghan/i.test(text)) {
    const existing = (() => {
      try {
        return room.getFlag<string[]>(content.toId, 'dinghan') || [];
      } catch {
        return [] as string[];
      }
    })();
    const trickPreferences = [
      'guohechaiqiao',
      'shunshouqianyang',
      'lebusishu',
      'bingliangcunduan',
      'juedou',
      'huogong',
      'nanmanruqing',
      'wanjianqifa',
      'tiesuolianhuan',
      'jiedaosharen',
      'wuxie',
    ];
    for (const keyword of trickPreferences) {
      const option = options.find(candidate => {
        const lower = String(candidate).toLowerCase();
        return lower.includes(keyword) && !existing.includes(candidate);
      });
      if (option !== undefined) {
        return select(option);
      }
    }
    return select(options.find(option => !existing.includes(option)) || options[0]);
  }

  if (/jueyan/i.test(text)) {
    const player = (() => {
      try {
        return room.getPlayerById(content.toId);
      } catch {
        return undefined;
      }
    })();
    const emptyScore = (section: string): number => {
      if (/shield/i.test(section)) {
        return 1;
      }
      if (/precious/i.test(section)) {
        return 2;
      }
      if (/weapon/i.test(section)) {
        return 3;
      }
      if (/ride/i.test(section)) {
        return 4;
      }
      return 10;
    };
    const sectionType = (section: string): CardType | undefined => {
      if (/shield/i.test(section)) {
        return CardType.Shield;
      }
      if (/precious/i.test(section)) {
        return CardType.Precious;
      }
      if (/weapon/i.test(section)) {
        return CardType.Weapon;
      }
      if (/offense/i.test(section)) {
        return CardType.OffenseRide;
      }
      if (/defense/i.test(section)) {
        return CardType.DefenseRide;
      }
      return undefined;
    };
    const scored = options
      .map(option => {
        const type = sectionType(String(option));
        let equipped: CardId | undefined;
        if (player && type !== undefined) {
          try {
            equipped = player.getEquipment(type);
          } catch {
            equipped = undefined;
          }
        }
        const score =
          equipped !== undefined ? 100 + AiLibrary.getCardValueofCard(equipped).value : emptyScore(String(option));
        return { option, score };
      })
      .sort((a, b) => a.score - b.score);
    return select(scored[0]?.option || options[0]);
  }

  if (/pingjian/i.test(text)) {
    const preferences = [
      'zhenlie',
      'lihun',
      'zhiheng',
      'rende',
      'fanjian',
      'guose',
      'tuxi',
      'luoshen',
      'luoying',
      'jizhi',
      'jianxiong',
      'fankui',
      'ganglie',
      'jieming',
      'fangzhu',
      'yiji',
      'jieyin',
      'qingnang',
      'lijian',
      'qiangxi',
      'quhu',
      'tianyi',
      'mengjin',
      'xuanfeng',
      'qingguo',
      'longdan',
      'wusheng',
      'dimeng',
      'mingce',
      'xianzhen',
      'juece',
      'mieji',
      'shenxing',
      'jijie',
      'gongxin',
      'qixi',
      'qice',
      'jujian',
      'yuce',
      'wangxi',
      'guixin',
      'huituo',
      'yaoming',
      'jilei',
      'chouce',
      'mou_jieyue',
      'chengxiang',
      'jiuyuan',
      'buqu',
      'zaiqi',
      'yinghun',
    ];
    const preferred = preferences.find(skillName => options.includes(skillName));
    return select(preferred || options[0]);
  }

  return undefined;
}

export function handleAskForChoosingCardAvailableTargetEvent(
  content: ServerEventFinder<GameEventIdentifiers.AskForChoosingCardAvailableTargetEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForChoosingCardAvailableTargetEvent> | undefined {
  const event = content as any;
  if (!event.user || event.cardId === undefined) {
    return undefined;
  }
  const user = (() => {
    try {
      return room.getPlayerById(event.user);
    } catch {
      return undefined;
    }
  })();
  if (!user) {
    return undefined;
  }
  const excluded = new Set<PlayerId>(event.exclude || []);
  const cardSkill = (() => {
    try {
      return Sanguosha.getCardById(event.cardId).Skill as any;
    } catch {
      return undefined;
    }
  })();
  const isValidTarget = (player: Player) => {
    if (player.Dead || excluded.has(player.Id)) {
      return false;
    }
    try {
      if (!room.isAvailableTarget(event.cardId, user.Id, player.Id)) {
        return false;
      }
      if (
        cardSkill &&
        typeof cardSkill.isCardAvailableTarget === 'function' &&
        !cardSkill.isCardAvailableTarget(user.Id, room, player.Id, [], [], event.cardId)
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };
  const target = AiLibrary.sortEnemiesByRole(room, user).find(isValidTarget);
  if (!target) {
    return undefined;
  }
  return {
    fromId: user.Id,
    selectedPlayers: [target.Id],
  } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardAvailableTargetEvent>;
}

export function handleAskForChoosingCardFallback(
  content: ServerEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>,
  room: Room,
): ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent> | undefined {
  const cardIds = (content as any).cardIds;
  const customCardFields = (content as any).customCardFields as { [field: string]: CardId[] | number } | undefined;
  const title = String((content as any).customTitle || (content as any).conversation || '');
  const amount = (content as any).amount || 1;
  if (/hongju/i.test(title) && customCardFields) {
    const allCards = Object.values(customCardFields).reduce<CardId[]>(
      (cards, value) => (value instanceof Array ? cards.concat(value) : cards),
      [],
    );
    const selected = sortCardsByValue([...new Set(allCards)], room).slice(0, amount);
    return {
      fromId: content.toId,
      selectedCards: selected,
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  if (!(cardIds instanceof Array) || cardIds.length === 0) {
    return undefined;
  }
  if (title.includes('qieting')) {
    const sorted = sortCardsByValue([...cardIds], room).reverse();
    return {
      fromId: content.toId,
      selectedCards: [sorted[0]],
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  if (/shenduan/i.test(title)) {
    const enoughCards = sortCardsByValue([...cardIds], room).slice(0, amount);
    return {
      fromId: content.toId,
      selectedCards: enoughCards.length > 0 ? [enoughCards[0]] : [],
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  if (/zongxuan/i.test(title)) {
    const owner = (() => {
      try {
        return room.getPlayerById(content.toId);
      } catch {
        return undefined;
      }
    })();
    const friend = owner ? AiLibrary.sortFriendsFromWeakToStrong(room, owner).find(player => !player.Dead) : undefined;
    if (!friend) {
      return {
        fromId: content.toId,
        selectedCards: [],
      } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
    }
    const sorted = sortCardsByValue([...cardIds], room).reverse();
    return {
      fromId: content.toId,
      selectedCards: sorted.length > 0 ? [sorted[0]] : [],
    } as ClientEventFinder<GameEventIdentifiers.AskForChoosingCardEvent>;
  }
  return undefined;
}
