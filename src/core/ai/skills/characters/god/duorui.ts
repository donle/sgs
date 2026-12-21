import {
  CharacterTriggerSkillTrigger,
  cardValue,
  pickPreferredOption,
  triggerInvoke,
} from 'core/ai/skills/characters/common/character_helpers';
import { CardType } from 'core/cards/card';
import type { CardId } from 'core/cards/libs/card_props';
import type { ClientEventFinder, GameEventIdentifiers, ServerEventFinder } from 'core/event/event';
import type { Player } from 'core/player/player';
import type { Room } from 'core/room/room';
import type { TriggerSkill } from 'core/skills/skill';

export class DuoRuiSkillTrigger extends CharacterTriggerSkillTrigger {
  protected decide(room: Room, ai: Player, skill: TriggerSkill, onEvent?: any) {
    return triggerInvoke(ai, skill);
  }

  onAskForChoosingOptionsEvent<T extends GameEventIdentifiers.AskForChoosingOptionsEvent>(
    content: ServerEventFinder<T>,
    room: Room,
  ): ClientEventFinder<T> | undefined {
    const options = content.options || [];
    if (options.length === 0) {
      return undefined;
    }
    const chooser = room.getPlayerById(content.toId);
    const equipOptions = options.filter(option => /section|precious/i.test(String(option)));
    if (equipOptions.length > 0) {
      const getSectionType = (option: string) => {
        const text = String(option).toLowerCase();
        if (text.includes('weapon')) {
          return CardType.Weapon;
        }
        if (text.includes('shield')) {
          return CardType.Shield;
        }
        if (text.includes('offense')) {
          return CardType.OffenseRide;
        }
        if (text.includes('defense')) {
          return CardType.DefenseRide;
        }
        if (text.includes('precious')) {
          return CardType.Precious;
        }
        return undefined;
      };
      const baseScore = (option: string) => {
        const text = String(option).toLowerCase();
        if (text.includes('precious')) {
          return 1;
        }
        if (text.includes('weapon')) {
          return 2;
        }
        if (text.includes('shield')) {
          return 3;
        }
        if (text.includes('offense')) {
          return 4;
        }
        if (text.includes('defense')) {
          return 5;
        }
        return 10;
      };
      const scored = equipOptions
        .map(option => {
          const type = getSectionType(option);
          let equipped: CardId | undefined;
          if (type !== undefined) {
            try {
              equipped = chooser.getEquipment(type);
            } catch {
              equipped = undefined;
            }
          }
          const score = equipped !== undefined ? 100 + cardValue(equipped) : baseScore(option);
          return { option, score };
        })
        .sort((a, b) => a.score - b.score);
      return { fromId: content.toId, selectedOption: scored[0].option } as ClientEventFinder<T>;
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
}
