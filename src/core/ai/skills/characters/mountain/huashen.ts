import {
  CharacterTriggerSkillTrigger,
  pickPreferredOption,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class HuaShenSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    _room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    if (options.length === 0) {
      return undefined;
    }
    const optionOne = options.find(option => String(option) === 'option-one');
    if (optionOne) {
      return { fromId: content.toId, selectedOption: optionOne } as ClientEventFinder<T>;
    }
    const selectedOption =
      pickPreferredOption(options, [
        'zhiheng',
        'luoshen',
        'luoying',
        'jizhi',
        'fanjian',
        'guose',
        'tuxi',
        'rende',
        'wusheng',
        'longdan',
        'qingguo',
        'jijiu',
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
        'dimeng',
        'mingce',
        'juece',
        'mieji',
        'shenxing',
        'jijie',
        'gongxin',
        'qixi',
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
        'yinghun',
        'wurong',
        'anguo',
        'huaiyi',
        'duliang',
        'kuangbi',
        'ziyuan',
        'fuman',
        'mizhao',
        'weimeng',
        'songshu',
        'boyan',
        'kuangfu',
        'fenglve',
        'yijiao',
        'songci',
        'daoshu',
        'minsi',
        'xuezhao',
        'jinglve',
        'hongyi',
        'wuyuan',
        'zhi_qiai',
        'shameng',
        'tanbei',
        'lveming',
      ]) || options[0];
    return { fromId: content.toId, selectedOption } as ClientEventFinder<T>;
  }

  onAskForChoosingCharacterEvent<T extends GameEventIdentifiers.AskForChoosingCharacterEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const amount = content.amount || 1;
    let characterIds = [...(content.characterIds || [])];
    try {
      const chooser = room.getPlayerById(content.toId);
      const current = chooser.getHuaShenInfo?.();
      if (current && current.characterId !== undefined && characterIds.length > amount) {
        characterIds = characterIds.filter(characterId => characterId !== current.characterId);
      }
    } catch {
      // ignore unavailable huashen info
    }
    return {
      fromId: content.toId,
      chosenCharacterIds: characterIds.slice(0, amount),
    } as ClientEventFinder<T>;
  }
}
