'use strict';
/* Pure-static UI preview adapter with 100% fictional sample records.
   Zero real personal data, zero backend dependencies, zero external API calls. */
(() => {
 if (typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype && HTMLDialogElement.prototype.showModal) {
  const origShowModal = HTMLDialogElement.prototype.showModal;
  HTMLDialogElement.prototype.showModal = function safeShowModal() {
   if (!this.open) return origShowModal.apply(this, arguments);
  };
 }

 const DEMO_NOTICE = '当前为纯静态界面演示版（全部数据均为虚构样例，不含后端服务）。完整导出与真实模型调用请在本机或内网服务中运行。';
 const SHA_FACULTY = 'demo111111111111111111111111111111111111111111111111111111111111';
 const SHA_ALUMNI = 'demo222222222222222222222222222222222222222222222222222222222222';
 const SHA_INTEGRATED = 'demo333333333333333333333333333333333333333333333333333333333333';

 const ALUMNI_OCCUPATION_GROUPS = [
  '高校教师（含专任、党校、荣休/退休）',
  '科研与智库人员（含研究院所、政策研究、博士后）',
  '学术编辑与出版（含兼科研）',
  '党政机关、事业单位与军队',
  '行政教辅与机构职员',
  '职业待核',
 ];

 function classifyAlumniOccupation(raw) {
  const s = String(raw || '').trim();
  if (!s || /职业待核|待核/.test(s)) return '职业待核';
  if (/编辑|出版|期刊/.test(s)) return '学术编辑与出版（含兼科研）';
  if (/高校|党校|助理教授|教授|教师/.test(s)) return '高校教师（含专任、党校、荣休/退休）';
  if (/科研|研究|智库|博士后|政策/.test(s)) return '科研与智库人员（含研究院所、政策研究、博士后）';
  if (/公务员|事业单位|军官|军队|党政/.test(s)) return '党政机关、事业单位与军队';
  if (/行政|教辅|职员/.test(s)) return '行政教辅与机构职员';
  return '其他职业';
 }

 const EXPERT_TITLE_GROUPS = [
  '教授（含主职兼任、Professeur）',
  '副教授（含日本准教授、明确对应岗）',
  '研究员／副研究员与研究机构职位（保留原称）',
  '高级讲师、Reader 与法语教研岗（保留原称）',
  '教学、实践与临床序列教授／副教授',
  '兼任、访问及其他学术职称',
 ];

 function classifyExpertTitle(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const low = s.toLowerCase();
  if (/高级讲师|法语原称/.test(s) || /senior lecturer|principal lecturer/.test(low) || (low.includes('reader') && !s.includes('官网明确'))) return EXPERT_TITLE_GROUPS[3];
  if (/教学教授|教学副教授|教学岗位|教学序列|实践教授|实践副教授|临床教授|临床副教授/.test(s) || /instructional professor|teaching professor|practice professor|professor of the? ?practice|clinical (?:associate )?professor/.test(low)) return EXPERT_TITLE_GROUPS[4];
  if (s.startsWith('教授') || s === '正教授' || low.startsWith('professeur')) return EXPERT_TITLE_GROUPS[0];
  if (/助理教授|兼任教授|兼职教授|访问教授|客座教授|兼任副教授|兼职副教授|访问副教授|客座副教授/.test(s) || /assistant professor|(?:adjunct|visiting).*professor/.test(low)) return EXPERT_TITLE_GROUPS[5];
  if (/研究员|研究員|副研究员|副研究員|研究岗位|研究机构/.test(s) || /research scientist|research fellow|research associate|senior researcher/.test(low)) {
   if (/副教授|准教授/.test(s)) return EXPERT_TITLE_GROUPS[1];
   if (s.includes('教授')) return EXPERT_TITLE_GROUPS[0];
   return EXPERT_TITLE_GROUPS[2];
  }
  if (/副教授|准教授/.test(s)) return EXPERT_TITLE_GROUPS[1];
  if (s.includes('教授')) return EXPERT_TITLE_GROUPS[0];
  return EXPERT_TITLE_GROUPS[5];
 }

 const EXPERT_CONNECTION_GROUPS = [
  '已确认大陆交流',
  '仅港澳台活动参考',
  '待核及其他涉华线索',
  '本轮未检得',
 ];

 function classifyExpertConnection(recordOrRaw) {
  const raw = typeof recordOrRaw === 'object' && recordOrRaw
   ? String(recordOrRaw._connection_group || recordOrRaw.values?.['大陆交流标记'] || '').trim()
   : String(recordOrRaw || '').trim();
  if (!raw || raw === '本轮未检得') return EXPERT_CONNECTION_GROUPS[3];
  if (EXPERT_CONNECTION_GROUPS.includes(raw)) return raw;
  if (raw === '有公开活动依据' || raw.startsWith('已确认')) return EXPERT_CONNECTION_GROUPS[0];
  if (/^(?:无|未|否|暂无)|无大陆|未见/.test(raw)) return EXPERT_CONNECTION_GROUPS[3];
  if (raw.includes('港澳台')) return EXPERT_CONNECTION_GROUPS[1];
  if (/待核|线索|涉华/.test(raw)) return EXPERT_CONNECTION_GROUPS[2];
  return EXPERT_CONNECTION_GROUPS[3];
 }

 const PROJECT_ROLE_GROUPS = ['负责人', '参与人', '角色未注明'];

 function classifyProjectRole(r) {
  const vals = r?.values || {};
  const raw = String(vals['核对后作者或角色'] || vals['作者/项目角色/任职职务'] || '').trim();
  if (!raw) return '角色未注明';
  if (/co[-\s]?pi(?![a-z0-9])|主要参与|参与人|参与|课题成员|项目成员|成员|主要参加|参加|主研/i.test(raw)) return '参与人';
  if (/子课题负责|首席研究员|项目负责人|课题负责人|负责人|主持人|主持|首席|课题组长|总负责|独立承担|(?<![a-z0-9-])pi(?![a-z0-9])/i.test(raw)) return '负责人';
  return '角色未注明';
 }

 const FACULTY = [
  { _id: 'faculty:6', _row: 6, _sheet: '教师名录（演示）', _pkuRank: [0, 'linzhiyuan'], _py: 'linzhiyuan', values: { '教师': '林致远', '官网职称': '教授、博士生导师', '官网人员分类': '专任教师', '官网主页': 'https://example.org/pku-soc-demo/faculty/linzhiyuan' }, links: { '官网主页': 'https://example.org/pku-soc-demo/faculty/linzhiyuan' } },
  { _id: 'faculty:7', _row: 7, _sheet: '教师名录（演示）', _pkuRank: [0, 'shenzhixing'], _py: 'shenzhixing', values: { '教师': '沈知行', '官网职称': '教授、博士生导师', '官网人员分类': '专任教师', '官网主页': 'https://example.org/pku-soc-demo/faculty/shenzhixing' }, links: { '官网主页': 'https://example.org/pku-soc-demo/faculty/shenzhixing' } },
  { _id: 'faculty:8', _row: 8, _sheet: '教师名录（演示）', _pkuRank: [1, 'sumingde'], _py: 'sumingde', values: { '教师': '苏明德', '官网职称': '长聘副教授', '官网人员分类': '专任教师', '官网主页': 'https://example.org/pku-soc-demo/faculty/sumingde' }, links: { '官网主页': 'https://example.org/pku-soc-demo/faculty/sumingde' } },
  { _id: 'faculty:9', _row: 9, _sheet: '教师名录（演示）', _pkuRank: [1, 'zhouqingyan'], _py: 'zhouqingyan', values: { '教师': '周清晏', '官网职称': '副教授', '官网人员分类': '专任教师', '官网主页': 'https://example.org/pku-soc-demo/faculty/zhouqingyan' }, links: { '官网主页': 'https://example.org/pku-soc-demo/faculty/zhouqingyan' } },
  { _id: 'faculty:10', _row: 10, _sheet: '教师名录（演示）', _pkuRank: [2, 'guyanchuan'], _py: 'guyanchuan', values: { '教师': '顾言川', '官网职称': '助理教授', '官网人员分类': '专任教师', '官网主页': 'https://example.org/pku-soc-demo/faculty/guyanchuan' }, links: { '官网主页': 'https://example.org/pku-soc-demo/faculty/guyanchuan' } },
  { _id: 'faculty:11', _row: 11, _sheet: '教师名录（演示）', _pkuRank: [2, 'yejianing'], _py: 'yejianing', values: { '教师': '叶嘉宁', '官网职称': '助理教授', '官网人员分类': '专任教师', '官网主页': 'https://example.org/pku-soc-demo/faculty/yejianing' }, links: { '官网主页': 'https://example.org/pku-soc-demo/faculty/yejianing' } },
 ];

 const WORKS = [
  { _id: 'works:101', _row: 101, _sheet: '成果总表（演示）', values: { '教师': '林致远', '官网人员分类': '专任教师', '成果类型': '论文', '年份': '2025', '时间原文/起止': '2025', '题名/项目/任职机构': '县域公共服务供给中的基层协商机制研究（演示样例）', '刊物/出版社/项目来源/颁奖机构': '《社会学研究（样例）》', '作者/项目角色/任职职务': '林致远、周清晏', '成果形式/类别': '期刊论文', '卷期页码/批准号': '2025年第2期，第42-64页', '发表或出版状态': '已发表' } },
  { _id: 'works:102', _row: 102, _sheet: '成果总表（演示）', values: { '教师': '林致远', '官网人员分类': '专任教师', '成果类型': '著作', '年份': '2024', '时间原文/起止': '2024', '题名/项目/任职机构': '城乡转型与社区治理结构变迁（演示样例）', '刊物/出版社/项目来源/颁奖机构': '燕园学术出版社（虚构）', '作者/项目角色/任职职务': '林致远 著', '成果形式/类别': '学术专著', '卷期页码/批准号': 'ISBN 978-7-0000-0102-4', '发表或出版状态': '已出版' } },
  { _id: 'works:103', _row: 103, _sheet: '成果总表（演示）', _project_role: '负责人', values: { '教师': '林致远', '官网人员分类': '专任教师', '成果类型': '科研项目', '年份': '2023', '时间原文/起止': '2023—2026', '题名/项目/任职机构': '数字时代基层社会协同治理的比较研究（演示样例）', '刊物/出版社/项目来源/颁奖机构': '国家社会科学基金重点项目（样例）', '作者/项目角色/任职职务': '主持', '成果形式/类别': '纵向课题', '卷期页码/批准号': 'DEMO-23ASH001', '发表或出版状态': '在研' } },
  { _id: 'works:104', _row: 104, _sheet: '成果总表（演示）', values: { '教师': '林致远', '官网人员分类': '专任教师', '成果类型': '获奖', '年份': '2024', '时间原文/起止': '2024', '题名/项目/任职机构': '城乡转型与社区治理结构变迁（演示样例）', '刊物/出版社/项目来源/颁奖机构': '高等学校人文社会科学优秀成果奖（样例）', '作者/项目角色/任职职务': '二等奖（第一完成人）', '成果形式/类别': '省部级奖项', '卷期页码/批准号': '2024年度', '发表或出版状态': '已授奖' } },
  { _id: 'works:105', _row: 105, _sheet: '成果总表（演示）', values: { '教师': '林致远', '官网人员分类': '专任教师', '成果类型': '社会任职', '年份': '2022', '时间原文/起止': '2022—2026', '题名/项目/任职机构': '中国社会治理研究会（虚构）', '刊物/出版社/项目来源/颁奖机构': '中国社会治理研究会（虚构）', '作者/项目角色/任职职务': '常务理事、学术委员会委员', '成果形式/类别': '学术团体任职', '卷期页码/批准号': '', '发表或出版状态': '在任' } },
  { _id: 'works:106', _row: 106, _sheet: '成果总表（演示）', values: { '教师': '沈知行', '官网人员分类': '专任教师', '成果类型': '论文', '年份': '2025', '时间原文/起止': '2025', '题名/项目/任职机构': '老龄化社区互助养老网络的演进路径（演示样例）', '刊物/出版社/项目来源/颁奖机构': '《社会发展评论（样例）》', '作者/项目角色/任职职务': '沈知行、林致远（第二作者）', '成果形式/类别': '期刊论文', '卷期页码/批准号': '2025年第1期，第18-37页', '发表或出版状态': '已发表' } },
  { _id: 'works:107', _row: 107, _sheet: '成果总表（演示）', _project_role: '负责人', values: { '教师': '沈知行', '官网人员分类': '专任教师', '成果类型': '科研项目', '年份': '2024', '时间原文/起止': '2024—2027', '题名/项目/任职机构': '超大城市社区照护体系的社会学评估（演示样例）', '刊物/出版社/项目来源/颁奖机构': '教育部人文社会科学重点研究基地重大项目（样例）', '作者/项目角色/任职职务': '主持', '成果形式/类别': '纵向课题', '卷期页码/批准号': 'DEMO-24JJD009', '发表或出版状态': '在研' } },
  { _id: 'works:108', _row: 108, _sheet: '成果总表（演示）', values: { '教师': '苏明德', '官网人员分类': '专任教师', '成果类型': '论文', '年份': '2024', '时间原文/起止': '2024', '题名/项目/任职机构': '青年零工劳动者的职业流动与社会保障诉求（演示样例）', '刊物/出版社/项目来源/颁奖机构': '《社会（样例）》', '作者/项目角色/任职职务': '苏明德', '成果形式/类别': '期刊论文', '卷期页码/批准号': '2024年第4期，第95-119页', '发表或出版状态': '已发表' } },
  { _id: 'works:109', _row: 109, _sheet: '成果总表（演示）', values: { '教师': '周清晏', '官网人员分类': '专任教师', '成果类型': '论文', '年份': '2025', '时间原文/起止': '2025', '题名/项目/任职机构': '县域公共服务供给中的基层协商机制研究（演示样例）', '刊物/出版社/项目来源/颁奖机构': '《社会学研究（样例）》', '作者/项目角色/任职职务': '林致远、周清晏（通讯作者）', '成果形式/类别': '期刊论文', '卷期页码/批准号': '2025年第2期，第42-64页', '发表或出版状态': '已发表' } },
  { _id: 'works:110', _row: 110, _sheet: '成果总表（演示）', values: { '教师': '周清晏', '官网人员分类': '专任教师', '成果类型': '获奖', '年份': '2023', '时间原文/起止': '2023', '题名/项目/任职机构': '当代农村家庭代际支持模式的实证分析（演示样例）', '刊物/出版社/项目来源/颁奖机构': '北京市哲学社会科学优秀成果奖（样例）', '作者/项目角色/任职职务': '二等奖（独立完成人）', '成果形式/类别': '省部级奖项', '卷期页码/批准号': '2023年度', '发表或出版状态': '已授奖' } },
  { _id: 'works:111', _row: 111, _sheet: '成果总表（演示）', values: { '教师': '顾言川', '官网人员分类': '专任教师', '成果类型': '论文', '年份': '2025', '时间原文/起止': '2025', '题名/项目/任职机构': 'Social Stratification and Urban Mobility in Comparative Perspective (Demo Sample)', '刊物/出版社/项目来源/颁奖机构': 'Journal of Comparative Sociology (Demo)', '作者/项目角色/任职职务': '顾言川（第一作者）', '成果形式/类别': 'SSCI 论文', '卷期页码/批准号': 'Vol. 48, No. 3, pp. 210-233', '发表或出版状态': '已发表' } },
  { _id: 'works:112', _row: 112, _sheet: '成果总表（演示）', _project_role: '负责人', values: { '教师': '叶嘉宁', '官网人员分类': '专任教师', '成果类型': '科研项目', '年份': '2024', '时间原文/起止': '2024—2026', '题名/项目/任职机构': '计算社会科学视角下的网络公共讨论演化机制（演示样例）', '刊物/出版社/项目来源/颁奖机构': '国家自然科学基金青年项目（样例）', '作者/项目角色/任职职务': '主持（林致远为指导顾问）', '成果形式/类别': '纵向课题', '卷期页码/批准号': 'DEMO-72400112', '发表或出版状态': '在研' } },
  { _id: 'works:113', _row: 113, _sheet: '成果总表（演示）', _project_role: '参与人', values: { '教师': '周清晏', '官网人员分类': '专任教师', '成果类型': '科研项目', '年份': '2023', '时间原文/起止': '2023—2026', '题名/项目/任职机构': '数字时代基层社会协同治理的比较研究（演示样例）', '刊物/出版社/项目来源/颁奖机构': '国家社会科学基金重点项目（样例）', '作者/项目角色/任职职务': '主要参与人', '成果形式/类别': '纵向课题', '卷期页码/批准号': 'DEMO-23ASH001', '发表或出版状态': '在研' } },
  { _id: 'works:114', _row: 114, _sheet: '成果总表（演示）', values: { '教师': '沈知行', '官网人员分类': '专任教师', '成果类型': '序言', '年份': '2024', '时间原文/起止': '2024', '题名/项目/任职机构': '《社会调查方法导论（演示译著）》中文版序言', '刊物/出版社/项目来源/颁奖机构': '燕园学术出版社（虚构）', '作者/项目角色/任职职务': '沈知行 撰序', '成果形式/类别': '序言（单列，不计入著作统计）', '卷期页码/批准号': 'ISBN 978-7-0000-0114-7', '发表或出版状态': '已出版' } },
 ];
 for (const w of WORKS) {
  const cat = w.values['成果类型'] || '';
  const tr = String(w.values['时间原文/起止'] || '').trim();
  const yr = String(w.values['年份'] || '').trim();
  w._display_time = (cat === '科研项目' || cat === '社会任职') ? (tr.replace(/[—–－\-~～至到]+\s*$/, '—至今') || yr) : (yr || tr);
 }

 const ALUMNI = [
  { _id: 'alumni:2', _row: 2, _sheet: '学术界系友（演示）', _person_id: 'DEMO-PER-301', _py: 'lujinghe', _research_tags: ['组织社会学', '基层治理', '制度变迁'], values: { '姓名': '陆景和', '职业': '高校教师（兼研究院所）', '任职单位': '华东人文大学社会学院（虚构）', '职称职务': '教授、社会学系副主任', '北大就读经历': '2007—2011 本科；2011—2016 博士', '各学历毕业年份': '本科：2011；博士：2016', '导师': '博士：林致远', '专业领域': '组织社会学、基层治理与制度变迁', '社会兼职': '华东社会学会理事（虚构）', '人才头衔': '省级青年学者计划（样例）', '与北大交流': '2024年返校作青年学者论坛主题报告（样例）' } },
  { _id: 'alumni:3', _row: 3, _sheet: '学术界系友（演示）', _person_id: 'DEMO-PER-302', _py: 'hansiqi', _research_tags: ['社会政策', '公共服务供给', '老龄治理'], values: { '姓名': '韩思齐', '职业': '党校教师', '任职单位': '滨海行政学院社会发展教研部（虚构）', '职称职务': '副教授', '北大就读经历': '2012—2015 硕士；2015—2019 博士', '各学历毕业年份': '硕士：2015；博士：2019', '导师': '博士：沈知行', '专业领域': '社会政策、公共服务供给与老龄治理', '社会兼职': '', '人才头衔': '', '与北大交流': '参与联合调研项目（样例）' } },
  { _id: 'alumni:4', _row: 4, _sheet: '学术界系友（演示）', _person_id: 'DEMO-PER-303', _py: 'chengwangshu', _research_tags: ['农村社会学', '城乡融合', '县域发展'], values: { '姓名': '程望舒', '职业': '科研人员（高校研究中心）', '任职单位': '南方社会发展研究院（虚构）', '职称职务': '副研究员', '北大就读经历': '2014—2018 博士', '各学历毕业年份': '博士：2018', '导师': '博士：林致远', '专业领域': '农村社会学、城乡融合与县域发展', '社会兼职': '', '人才头衔': '', '与北大交流': '2025年参加学术研讨会（样例）' } },
  { _id: 'alumni:5', _row: 5, _sheet: '学术界系友（演示）', _person_id: 'DEMO-PER-304', _py: 'xujiayan', _research_tags: ['城市更新', '住房政策', '流动人口'], values: { '姓名': '许嘉言', '职业': '智库研究', '任职单位': '中州公共政策研究所（虚构）', '职称职务': '研究员、社会政策室主任', '北大就读经历': '2009—2012 硕士', '各学历毕业年份': '硕士：2012', '导师': '硕士：周清晏', '专业领域': '城市更新、住房政策与流动人口', '社会兼职': '', '人才头衔': '', '与北大交流': '' } },
  { _id: 'alumni:6', _row: 6, _sheet: '学术界系友（演示）', _person_id: 'DEMO-PER-305', _py: 'jiangshuying', _research_tags: ['社会学理论', '学术史', '知识社会学'], values: { '姓名': '江疏影', '职业': '编辑、科研人员', '任职单位': '《社会观察评论》编辑部（虚构）', '职称职务': '编审、栏目主编', '北大就读经历': '2006—2010 本科；2010—2013 硕士', '各学历毕业年份': '本科：2010；硕士：2013', '导师': '硕士：沈知行', '专业领域': '社会学理论、学术史与知识社会学', '社会兼职': '期刊协会社会学专委会成员（虚构）', '人才头衔': '', '与北大交流': '2024年赴系举办论文写作与审稿讲座（样例）' } },
  { _id: 'alumni:7', _row: 7, _sheet: '学术界系友（演示）', _person_id: 'DEMO-PER-306', _py: 'wenjingming', _research_tags: ['区域规划', '民生政策评估'], values: { '姓名': '温景明', '职业': '公务员', '任职单位': '江南省发展和改革研究室（虚构）', '职称职务': '社会发展处处长', '北大就读经历': '2005—2009 本科；2009—2012 硕士', '各学历毕业年份': '本科：2009；硕士：2012', '导师': '硕士：林致远', '专业领域': '区域规划与民生政策评估', '社会兼职': '', '人才头衔': '', '与北大交流': '' } },
  { _id: 'alumni:8', _row: 8, _sheet: '学术界系友（演示）', _person_id: 'DEMO-PER-307', _py: 'xieqingyuan', _research_tags: ['高等教育管理', '科研组织协调'], values: { '姓名': '谢清源', '职业': '行政教辅人员', '任职单位': '燕园人文高等研究院（虚构）', '职称职务': '科研事务主管', '北大就读经历': '2016—2019 硕士', '各学历毕业年份': '硕士：2019', '导师': '硕士：苏明德', '专业领域': '高等教育管理与科研组织协调', '社会兼职': '', '人才头衔': '', '与北大交流': '长期协助跨校学术论坛组织（样例）' } },
  { _id: 'alumni:9', _row: 9, _sheet: '学术界系友（演示）', _person_id: 'DEMO-PER-308', _py: 'menganlan', _research_tags: ['环境社会学', '社区参与'], values: { '姓名': '孟安澜', '职业': '职业待核', '任职单位': '待核实', '职称职务': '', '北大就读经历': '2017—2021 博士', '各学历毕业年份': '博士：2021', '导师': '博士：周清晏', '专业领域': '环境社会学与社区参与', '社会兼职': '', '人才头衔': '', '与北大交流': '' } },
 ];

 const EXPERTS = [
  { _id: 'expert:1', _row: 12, _sheet: '外审专家主表（演示）', _person_id: 'DEMO-PER-101', _py: 'eleanor vance', _title_group: EXPERT_TITLE_GROUPS[0], _connection_group: '已确认大陆交流', _research_tags: ['比较福利制度', '城市不平等', '质性研究方法'], values: { '姓名': 'Dr. Eleanor Vance', '任职单位': 'Northbridge University (Demo)', '院系': 'Department of Sociology', '国家与地区': '英国', '职称职务': 'Professor of Sociology', '职称类别': '教授', '专业领域': '比较福利制度；城市不平等；质性研究方法；基层社会治理', '发表依据': '近十年于多家国际社会学核心期刊发表比较福利制度与城市治理研究（演示样例）', '学术称号': 'Fellow of the Social Science Academy (Demo)', '学术任职': 'Editorial Board Member, Comparative Social Policy Review (Demo)', '大陆交流标记': '有公开活动依据', '港澳台活动': '无记录', '交流依据': '2024年受邀参加大陆高校社会学线上专题论坛并作主旨发言（线上，演示样例）', '官方主页': 'https://example.org/pku-soc-demo/experts/eleanor-vance', '备注': '界面演示样例，非真实专家信息。' } },
  { _id: 'expert:2', _row: 24, _sheet: '外审专家主表（演示）', _person_id: 'DEMO-PER-102', _py: 'kenji takahashi', _title_group: EXPERT_TITLE_GROUPS[0], _connection_group: '已确认大陆交流', _research_tags: ['老龄化社会', '家庭人口学', '东亚社会政策'], values: { '姓名': 'Dr. Kenji Takahashi', '任职单位': 'Kansai Metropolitan University (Demo)', '院系': 'Graduate School of Human Sciences', '国家与地区': '日本', '职称职务': 'Professor', '职称类别': '教授', '专业领域': '老龄化社会；家庭人口学；东亚社会政策', '发表依据': '出版东亚老龄化与家庭代际关系专著两部，持续在国际人口与社会学期刊发表论文（演示样例）', '学术称号': '', '学术任职': 'Vice President, East Asian Demographic Forum (Demo)', '大陆交流标记': '有公开活动依据', '港澳台活动': '曾赴香港高校短期访问（样例）', '交流依据': '2023年赴北京参加东亚老龄社会比较国际会议（演示样例）', '官方主页': 'https://example.org/pku-soc-demo/experts/kenji-takahashi', '备注': '' } },
  { _id: 'expert:3', _row: 39, _sheet: '外审专家主表（演示）', _person_id: 'DEMO-PER-103', _py: 'claire beaumont', _title_group: EXPERT_TITLE_GROUPS[1], _connection_group: '本轮未检得', _research_tags: ['文化社会学', '教育分层', '定量分析'], values: { '姓名': 'Dr. Claire Beaumont', '任职单位': 'Université de Montclair (Demo)', '院系': 'Institut de Sociologie', '国家与地区': '法国', '职称职务': 'Associate Professor (Maître de conférences HDR)', '职称类别': '副教授', '专业领域': '文化社会学；教育分层；定量分析', '发表依据': '在欧洲社会学与教育分层研究领域持续发表英文及法文同行评审论文（演示样例）', '学术称号': '', '学术任职': '', '大陆交流标记': '本轮未检得', '港澳台活动': '无记录', '交流依据': '', '官方主页': 'https://example.org/pku-soc-demo/experts/claire-beaumont', '备注': '' } },
  { _id: 'expert:4', _row: 51, _sheet: '外审专家主表（演示）', _person_id: 'DEMO-PER-104', _py: 'samuel okafor', _title_group: EXPERT_TITLE_GROUPS[0], _connection_group: '已确认大陆交流', _research_tags: ['经济社会学', '组织社会学', '计算社会科学'], values: { '姓名': 'Dr. Samuel Okafor', '任职单位': 'Pacific Coast University (Demo)', '院系': 'Department of Sociology', '国家与地区': '美国', '职称职务': 'Professor & Department Chair', '职称类别': '教授', '专业领域': '经济社会学；组织社会学；计算社会科学', '发表依据': '长期在组织社会学与经济社会学主流期刊发表论文并担任编委（演示样例）', '学术称号': '', '学术任职': 'Associate Editor, Organizational Studies Quarterly (Demo)', '大陆交流标记': '有公开活动依据', '港澳台活动': '无记录', '交流依据': '所指导博士生曾赴大陆合作团队开展联合田野与学术交流（标为学生交流，演示样例）', '官方主页': 'https://example.org/pku-soc-demo/experts/samuel-okafor', '备注': '' } },
  { _id: 'expert:5', _row: 63, _sheet: '外审专家主表（演示）', _person_id: 'DEMO-PER-105', _py: 'henrik lindholm', _title_group: EXPERT_TITLE_GROUPS[3], _connection_group: '仅港澳台活动参考', _research_tags: ['环境社会学', '社区韧性', '社会网络'], values: { '姓名': 'Dr. Henrik Lindholm', '任职单位': 'Nordic School of Social Research (Demo)', '院系': 'Department of Sociology', '国家与地区': '瑞典', '职称职务': 'Senior Lecturer in Sociology', '职称类别': '高级讲师（保留Senior Lecturer原称）', '专业领域': '环境社会学；社区韧性；社会网络', '发表依据': '在北欧与欧洲核心社会学期刊持续发表环境治理与社会资本研究论文（演示样例）', '学术称号': '', '学术任职': '', '大陆交流标记': '仅港澳台活动参考', '港澳台活动': '2024年赴香港参加东亚社会学双年会（演示样例）', '交流依据': '', '官方主页': 'https://example.org/pku-soc-demo/experts/henrik-lindholm', '备注': '' } },
  { _id: 'expert:6', _row: 75, _sheet: '外审专家主表（演示）', _person_id: 'DEMO-PER-106', _py: 'amara mensah', _title_group: EXPERT_TITLE_GROUPS[2], _connection_group: '待核及其他涉华线索', _research_tags: ['医疗社会学', '生命历程', '人口健康'], values: { '姓名': 'Dr. Amara Mensah', '任职单位': 'Atlantic Institute for Social Research (Demo)', '院系': 'Population and Health Unit', '国家与地区': '德国', '职称职务': 'Senior Research Fellow', '职称类别': '研究员（保留研究职称）', '专业领域': '医疗社会学；生命历程；人口健康', '发表依据': '在健康不平等与生命历程研究领域持续发表英文核心论文（演示样例）', '学术称号': '', '学术任职': '', '大陆交流标记': '仅有待核线索', '港澳台活动': '无记录', '交流依据': '公开议程提及拟参与跨国合作课题研讨，具体主办与出席待进一步核实（演示样例）', '官方主页': 'https://example.org/pku-soc-demo/experts/amara-mensah', '备注': '' } },
 ];

 const BENCHMARKS = [
  { _id: 'benchmark:1', _row: 8, _sheet: '对标学者主表（演示）', _person_id: 'DEMO-PER-201', _py: 'hannah lindqvist', _research_tags: ['社会流动', '劳动力市场', '定量研究方法'], values: { '姓名': 'Dr. Hannah Lindqvist', '任职单位': 'Westminster Institute of Social Science (Demo)', '院系': 'Department of Sociology', '国家与地区': '英国', '职称职务': 'Professor of Sociology', '准入类别': '近十年晋升正教授', '直接长聘依据': '个人履历与院系公开任命公告确认', '研究领域': '社会流动、劳动力市场、定量研究方法', '官方主页': 'https://example.org/pku-soc-demo/benchmarks/hannah-lindqvist' }, career_events: [{ event_type: '入职助理教授 / 讲师岗位', event_date_raw: '2014-09-01', status: '月' }, { event_type: '有条件长聘或稳定副教授角色', event_date_raw: '2018-01-01; 2018-12-31', status: '年' }, { event_type: '晋升正教授', event_date_raw: '2023-09-01', status: '月' }] },
  { _id: 'benchmark:2', _row: 19, _sheet: '对标学者主表（演示）', _person_id: 'DEMO-PER-202', _py: 'mateo alvarez', _research_tags: ['城市社会学', '住房政策', '空间人口学'], values: { '姓名': 'Dr. Mateo Alvarez', '任职单位': 'Midland State University (Demo)', '院系': 'Department of Sociology', '国家与地区': '美国', '职称职务': 'Associate Professor (Tenured)', '准入类别': '近十年取得长聘副教授', '直接长聘依据': '官方 CV 明确标注长聘授予年份', '研究领域': '城市社会学、住房政策、空间人口学', '官方主页': 'https://example.org/pku-soc-demo/benchmarks/mateo-alvarez' }, career_events: [{ event_type: '入职助理教授', event_date_raw: '2016-08-15', status: '日' }, { event_type: '取得长聘副教授', event_date_raw: '2022-07-01', status: '月' }] },
  { _id: 'benchmark:3', _row: 33, _sheet: '对标学者主表（演示）', _person_id: 'DEMO-PER-203', _py: 'priya ramanathan', _research_tags: ['人口迁移', '健康不平等', '家庭社会学'], values: { '姓名': 'Dr. Priya Ramanathan', '任职单位': 'Harborview University (Demo)', '院系': 'Department of Sociology', '国家与地区': '加拿大', '职称职务': 'Associate Professor', '准入类别': '近十年取得长聘副教授', '直接长聘依据': '院校聘任制度推定（长聘轨考核期满）', '研究领域': '人口迁移、健康不平等、家庭社会学', '官方主页': 'https://example.org/pku-soc-demo/benchmarks/priya-ramanathan' }, career_events: [{ event_type: '入职助理教授', event_date_raw: '2017-07-01', status: '月' }, { event_type: '有条件长聘或稳定副教授角色', event_date_raw: '2023-01-01; 2023-12-31', status: '年' }] },
 ];

 const BENCHMARK_ARTICLES = [
  { _id: 'bmart:1', _row: 101, _sheet: '对标发表总表（演示）', _person_id: 'DEMO-PER-201', values: { '成果名称': 'Occupational Mobility and Institutional Pathways Across European Labor Markets (Demo)', '姓名': 'Dr. Hannah Lindqvist', '任职单位': 'Westminster Institute of Social Science (Demo)', '刊物': 'European Sociological Review (Demo)', '年份': '2022', '原分区': 'Q1', 'SSCI': '是', 'SCIE': '否', '原统计纳入': '纳入主统计', '作者顺序类别': '独作', '作者数量口径': '1 人（独作）', 'AP阶段': '不适用', 'AT阶段': '不适用', 'AF阶段': '确定窗口内', 'TF阶段': '确定窗口内' } },
  { _id: 'bmart:2', _row: 102, _sheet: '对标发表总表（演示）', _person_id: 'DEMO-PER-201', values: { '成果名称': 'Educational Expansion and Intergenerational Earnings Persistence (Demo)', '姓名': 'Dr. Hannah Lindqvist', '任职单位': 'Westminster Institute of Social Science (Demo)', '刊物': 'Social Forces (Demo)', '年份': '2017', '原分区': 'Q1', 'SSCI': '是', 'SCIE': '否', '原统计纳入': '纳入主统计', '作者顺序类别': '第一作者', '作者数量口径': '2 人合著', 'AP阶段': '确定窗口内', 'AT阶段': '确定窗口内', 'AF阶段': '不适用', 'TF阶段': '不适用' } },
  { _id: 'bmart:3', _row: 205, _sheet: '对标发表总表（演示）', _person_id: 'DEMO-PER-202', values: { '成果名称': 'Neighborhood Revitalization and Residential Displacement in Metropolitan Regions (Demo)', '姓名': 'Dr. Mateo Alvarez', '任职单位': 'Midland State University (Demo)', '刊物': 'American Journal of Sociology (Demo)', '年份': '2021', '原分区': 'Q1', 'SSCI': '是', 'SCIE': '否', '原统计纳入': '纳入主统计', '作者顺序类别': '独作', '作者数量口径': '1 人（独作）', 'AP阶段': '确定窗口内', 'AT阶段': '确定窗口内', 'AF阶段': '不适用', 'TF阶段': '不适用' } },
  { _id: 'bmart:4', _row: 206, _sheet: '对标发表总表（演示）', _person_id: 'DEMO-PER-202', values: { '成果名称': 'Spatial Segregation and Local Governance Capacity (Demo, citing Hannah Lindqvist)', '姓名': 'Dr. Mateo Alvarez', '任职单位': 'Midland State University (Demo)', '刊物': 'Urban Studies (Demo)', '年份': '2020', '原分区': 'Q1', 'SSCI': '是', 'SCIE': '否', '原统计纳入': '纳入主统计', '作者顺序类别': '第一作者', '作者数量口径': '2 人合著', 'AP阶段': '确定窗口内', 'AT阶段': '确定窗口内', 'AF阶段': '不适用', 'TF阶段': '不适用' } },
  { _id: 'bmart:5', _row: 310, _sheet: '对标发表总表（演示）', _person_id: 'DEMO-PER-203', values: { '成果名称': 'Transnational Care Networks and Immigrant Health Trajectories (Demo)', '姓名': 'Dr. Priya Ramanathan', '任职单位': 'Harborview University (Demo)', '刊物': 'Journal of Health and Social Behavior (Demo)', '年份': '2022', '原分区': 'Q1', 'SSCI': '是', 'SCIE': '否', '原统计纳入': '纳入主统计', '作者顺序类别': '第一作者', '作者数量口径': '3 人合著', 'AP阶段': '确定窗口内', 'AT阶段': '确定窗口内', 'AF阶段': '不适用', 'TF阶段': '不适用' } },
  { _id: 'bmart:6', _row: 311, _sheet: '对标发表总表（演示）', _person_id: 'DEMO-PER-203', values: { '成果名称': 'Family Structure and Youth Transitions in Urban Canada (Demo)', '姓名': 'Dr. Priya Ramanathan', '任职单位': 'Harborview University (Demo)', '刊物': 'Canadian Review of Sociology (Demo)', '年份': '2023', '原分区': 'Q2', 'SSCI': '是', 'SCIE': '否', '原统计纳入': '纳入主统计', '作者顺序类别': '通讯作者', '作者数量口径': '2 人合著', 'AP阶段': '同年待定', 'AT阶段': '同年待定', 'AF阶段': '不适用', 'TF阶段': '不适用' } },
 ];

 const DB_MAP = {
  faculty: { label: '系内教师数据库', file: '系内教师成果演示表（虚构样例）.xlsx', sheet: '教师名录（演示）', sha256: SHA_FACULTY, rows: FACULTY },
  alumni: { label: '系友数据库', file: '系友资料演示表（虚构样例）.xlsx', sheet: '学术界系友（演示）', sha256: SHA_ALUMNI, rows: ALUMNI },
  experts: { label: '外审专家数据库', file: '虚拟演示整合库（demo_only.sqlite3）', sheet: '外审专家主表（演示）', sha256: SHA_INTEGRATED, rows: EXPERTS },
  benchmarks: { label: '海外对标学者', file: '虚拟演示整合库（demo_only.sqlite3）', sheet: '对标学者主表（演示）', sha256: SHA_INTEGRATED, rows: BENCHMARKS },
  works: { label: '学术成果', file: '系内教师成果演示表（虚构样例）.xlsx', sheet: '成果总表（演示）', sha256: SHA_FACULTY, rows: WORKS },
  benchmark_articles: { label: '海外对标学者 · 发表记录', file: '虚拟演示整合库（demo_only.sqlite3）', sheet: '对标发表总表（演示）', sha256: SHA_INTEGRATED, rows: BENCHMARK_ARTICLES },
 };

 const INTEGRATED_TABLES = [
  { id: 'person', label: '人物主索引表', group: 'core', key: 'person_id', labels: { name: '姓名', role_group: '所属名录', institution: '任职单位' }, rows: [{ person_id: 'DEMO-PER-001', name: '林致远', role_group: '系内教师', institution: '北京大学社会学系（演示）' }, { person_id: 'DEMO-PER-101', name: 'Dr. Eleanor Vance', role_group: '外审专家', institution: 'Northbridge University (Demo)' }, { person_id: 'DEMO-PER-201', name: 'Dr. Hannah Lindqvist', role_group: '海外对标学者', institution: 'Westminster Institute of Social Science (Demo)' }] },
  { id: 'teacher_profile', label: '系内教师档案表', group: 'core', key: 'id', labels: { name: '教师', title: '官网职称', category: '人员分类' }, rows: FACULTY.map(f => ({ id: f._id, name: f.values['教师'], title: f.values['官网职称'], category: f.values['官网人员分类'] })) },
  { id: 'teacher_record', label: '教师成果登记表', group: 'core', key: 'id', labels: { teacher_name: '教师', work_type: '成果类型', work_title: '成果名称', year_raw: '年份' }, rows: WORKS.map(w => ({ id: w._id, teacher_name: w.values['教师'], work_type: w.values['成果类型'], work_title: w.values['题名/项目/任职机构'], year_raw: w.values['年份'] })) },
  { id: 'alumni_profile', label: '系友档案表', group: 'core', key: 'id', labels: { name: '姓名', occupation: '职业', institution: '任职单位' }, rows: ALUMNI.map(a => ({ id: a._id, name: a.values['姓名'], occupation: a.values['职业'], institution: a.values['任职单位'] })) },
  { id: 'expert_profile', label: '外审专家档案表', group: 'core', key: 'id', labels: { name: '姓名', institution: '任职单位', region: '国家与地区' }, rows: EXPERTS.map(e => ({ id: e._id, name: e.values['姓名'], institution: e.values['任职单位'], region: e.values['国家与地区'] })) },
  { id: 'benchmark_profile', label: '海外对标学者表', group: 'core', key: 'id', labels: { name: '姓名', institution: '任职单位', admission_category: '准入类别' }, rows: BENCHMARKS.map(b => ({ id: b._id, name: b.values['姓名'], institution: b.values['任职单位'], admission_category: b.values['准入类别'] })) },
  { id: 'benchmark_article', label: '对标发表记录表', group: 'core', key: 'id', labels: { title: '成果名称', author_name: '学者姓名', journal: '刊物', pub_year: '年份' }, rows: BENCHMARK_ARTICLES.map(a => ({ id: a._id, title: a.values['成果名称'], author_name: a.values['姓名'], journal: a.values['刊物'], pub_year: a.values['年份'] })) },
  { id: 'advisor_relationship', label: '系友师承关系表', group: 'core', key: 'rel_id', labels: { advisor_name_raw: '原载导师', match_status: '挂链状态' }, rows: [{ rel_id: 'DEMO-AR-1', advisor_name_raw: '林致远', match_status: '博士在职导师（正式挂链）' }, { rel_id: 'DEMO-AR-2', advisor_name_raw: '沈知行', match_status: '博士在职导师（正式挂链）' }] },
  { id: 'person_link_candidate', label: '跨表重名与身份关联候选', group: 'review', key: 'link_id', labels: { name_a: '人物A姓名', category_a: '人物A类别', name_b: '人物B姓名', category_b: '人物B类别', review_status: '审核状态' }, rows: [{ link_id: 'DEMO-PLC-1', name_a: '陆景和', category_a: '毕业生', name_b: '陆景和', category_b: '合作学者（演示）', review_status: '演示样例（待裁跨表策略）' }] },
  { id: 'data_quality_issue', label: '待核质量记录（后台）', group: 'review', key: 'issue_id', labels: { table_name: '对应表', check_name: '检查项', detail: '说明' }, rows: [{ issue_id: 'DEMO-DQI-1', table_name: 'alumni_profile', check_name: '职业待核', detail: '演示记录 1 条待补充任职单位（不含敏感字段）' }] },
  { id: 'source_file', label: '来源文件与版本指纹', group: 'provenance', key: 'source_id', labels: { file_name: '演示来源名', sha256: '指纹' }, rows: [{ source_id: 'DEMO-SRC-1', file_name: '系内教师成果演示表（虚构样例）.xlsx', sha256: SHA_FACULTY }, { source_id: 'DEMO-SRC-2', file_name: '系友资料演示表（虚构样例）.xlsx', sha256: SHA_ALUMNI }] },
 ];

 let connectionState = {
  provider: 'deepseek',
  model: 'deepseek-flash',
  model_label: 'DeepSeek-V4.1-Flash（静态演示模拟）',
  reasoning_effort: 'high',
  destination: '纯静态演示模式（不连外网，请勿填入真实 API 密钥）',
  configured: true,
  external_allowed: false,
  local: true,
  live_call_verified: false,
  connection_message: '当前为纯静态界面演示模式，所有对话与起草均在浏览器内以虚构样例模拟。',
  deepseek_key_present: false,
  deepseek_key_source: '',
  codex_available: true,
  codex_model: '',
  internal_base_url: '',
  internal_model: '',
  internal_key_present: false,
  internal_key_source: '',
 };

 let taskSeq = 3;
 let sessionSeq = 3;
 let proposalSeq = 2;

 const TASKS = {
  'demo-task-review': {
   id: 'demo-task-review',
   instruction: '整理林致远教授近五年代表性科研成果与学科贡献摘要（演示样例），缺失信息单独列出。',
   workflow: 'report',
   state: 'review',
   approved: false,
   archived: false,
   revision: 1,
   templates: [],
   scope: { databases: ['faculty', 'works'] },
   cloud_allowed: true,
   outdated: false,
   error: '',
   progress: { detail: '已按虚构演示资料生成候选稿，待人工核对' },
   chat_id: 'demo-chat-1',
   conversation_state: 'complete',
   candidate_message_id: null,
   auto_preview_allowed: false,
   sources: {
    'SRC-F6': { database: 'faculty', sheet: '教师名录（演示）', row: 6, values: { '教师': '林致远', '官网职称': '教授、博士生导师', '官网人员分类': '专任教师' } },
    'SRC-W101': { database: 'works', sheet: '成果总表（演示）', row: 101, values: { '教师': '林致远', '成果类型': '论文', '年份': '2025', '题名/项目/任职机构': '县域公共服务供给中的基层协商机制研究（演示样例）' } },
    'SRC-W102': { database: 'works', sheet: '成果总表（演示）', row: 102, values: { '教师': '林致远', '成果类型': '著作', '年份': '2024', '题名/项目/任职机构': '城乡转型与社区治理结构变迁（演示样例）' } },
    'SRC-W103': { database: 'works', sheet: '成果总表（演示）', row: 103, values: { '教师': '林致远', '成果类型': '科研项目', '年份': '2023', '题名/项目/任职机构': '数字时代基层社会协同治理的比较研究（演示样例）' } },
   },
   result: {
    title: '林致远教授近五年代表性成果与学科贡献摘要（演示样例）',
    sections: [
     { heading: '一、基本情况与研究主线', text: '林致远（虚构演示教师），现任北京大学社会学系教授、博士生导师（专任教师）。近五年围绕城乡转型、县域公共服务供给与基层协商治理开展系统研究，形成论文、专著与国家级课题相互支撑的成果布局。', sources: ['SRC-F6'] },
     { heading: '二、代表性发表与学术专著', text: '2025年在《社会学研究（样例）》发表合作论文《县域公共服务供给中的基层协商机制研究（演示样例）》；2024年出版学术专著《城乡转型与社区治理结构变迁（演示样例）》，并获高等学校人文社会科学优秀成果二等奖（样例）。', sources: ['SRC-W101', 'SRC-W102'] },
     { heading: '三、主持项目与学术服务', text: '2023年起主持国家社会科学基金重点项目“数字时代基层社会协同治理的比较研究（演示样例）”（项目批准号 DEMO-23ASH001；按规范不列示敏感经费信息）；同时担任中国社会治理研究会（虚构）常务理事。', sources: ['SRC-W103'] },
    ],
    template_edits: [],
    missing: ['演示库未收录课程教学学时与人才培养统计，正式提交前需由教务口补充。'],
    questions: ['请确认正文是否需要按期刊/专著分开列出详细卷期页码。'],
    data_suggestions: [],
    output_checks: ['结构完整'],
   },
   events: [
    { time: '2026-12-06 10:00', text: '创建演示材料任务' },
    { time: '2026-12-06 10:01', text: '按虚构样例资料生成第 1 版审阅初稿，可在线修改或点击「下载 Word」查看导出窗口' },
   ],
  },
  'demo-task-approved': {
   id: 'demo-task-approved',
   instruction: '按学科评估样表回填苏明德副教授近五年代表性发表记录（已确认演示样例）。',
   workflow: 'forms',
   state: 'approved',
   approved: true,
   archived: false,
   revision: 2,
   templates: [{
    id: 'tpl-demo-1',
    name: '学科评估教师简表（演示模板）.docx',
    kind: 'docx',
    notes: ['演示模板，仅用于展示原模板查看与回填核对界面。'],
    items: [
     { target: '表格1 · 第2行 第2列（姓名与职称）', before: '', editable: true },
     { target: '表格1 · 第3行 第2列（代表性论文）', before: '', editable: true },
     { target: '表格1 · 第4行 第2列（院系审核意见）', before: '（由院系盖章填写）', editable: false },
    ],
   }],
   scope: { databases: ['faculty', 'works'] },
   cloud_allowed: true,
   outdated: false,
   error: '',
   progress: { detail: '第 2 版已确认，可查看已回填内容与下载界面' },
   chat_id: 'demo-chat-2',
   conversation_state: 'complete',
   candidate_message_id: null,
   auto_preview_allowed: false,
   sources: {
    'SRC-F8': { database: 'faculty', sheet: '教师名录（演示）', row: 8, values: { '教师': '苏明德', '官网职称': '长聘副教授' } },
    'SRC-W108': { database: 'works', sheet: '成果总表（演示）', row: 108, values: { '教师': '苏明德', '成果类型': '论文', '年份': '2024', '题名/项目/任职机构': '青年零工劳动者的职业流动与社会保障诉求（演示样例）' } },
   },
   result: {
    title: '学科评估教师简表回填核对稿（苏明德 · 演示样例）',
    sections: [
     { heading: '填报说明', text: '本任务已完成样例模板字段回填，原模板签字审批栏保持空白不动。', sources: ['SRC-F8'] },
    ],
    template_edits: [
     { file_id: 'tpl-demo-1', target: '表格1 · 第2行 第2列', label: '姓名与职称', before: '', after: '苏明德（长聘副教授）', reason: '依据演示教师名录第 8 行填写', sources: ['SRC-F8'] },
     { file_id: 'tpl-demo-1', target: '表格1 · 第3行 第2列', label: '近五年代表性成果', before: '', after: '《青年零工劳动者的职业流动与社会保障诉求（演示样例）》，《社会（样例）》2024年第4期，第95-119页', reason: '依据演示成果总表第 108 行填写', sources: ['SRC-W108'] },
    ],
    missing: [],
    questions: [],
    data_suggestions: [],
    output_checks: ['模板回填位置核对通过'],
   },
   events: [
    { time: '2026-12-05 15:20', text: '上传演示模板并生成候选回填内容' },
    { time: '2026-12-05 15:32', text: '人工核对并确认第 2 版' },
   ],
  },
 };

 const SESSIONS = {
  'demo-chat-1': {
   id: 'demo-chat-1',
   title: '林致远教授近五年成果摘要（演示）',
   task_id: 'demo-task-review',
   owned_task: true,
   state: 'complete',
   pending: false,
   archived: false,
   cloud_allowed: true,
   material_revision: 1,
   used_databases: ['faculty', 'works'],
   scope: { databases: ['faculty', 'works'] },
   templates: [],
   sources: TASKS['demo-task-review'].sources,
   events: [{ time: '10:01', text: '静态演示模拟回复完成' }],
   messages: [
    { id: 'm-1', role: 'user', status: 'complete', content: '请整理林致远教授近五年的代表性成果，形成一份简明摘要，缺少的资料请注明。' },
    { id: 'm-2', role: 'assistant', status: 'complete', content: '已按演示数据库汇总林致远教授 2022–2025 年的论文、专著、国家级项目与社会任职（不含经费敏感项），并同步形成审阅初稿。如需调整篇幅或补充说明，可直接继续提问。', sources: ['SRC-F6', 'SRC-W101', 'SRC-W102'], material: TASKS['demo-task-review'].result, applied_revision: 1 },
   ],
  },
  'demo-chat-2': {
   id: 'demo-chat-2',
   title: '学科评估教师简表回填（演示）',
   task_id: 'demo-task-approved',
   owned_task: true,
   state: 'complete',
   pending: false,
   archived: false,
   cloud_allowed: true,
   material_revision: 2,
   used_databases: ['faculty', 'works'],
   scope: { databases: ['faculty', 'works'] },
   templates: TASKS['demo-task-approved'].templates,
   sources: TASKS['demo-task-approved'].sources,
   events: [{ time: '15:32', text: '已完成演示回填确认' }],
   messages: [
    { id: 'm-3', role: 'user', status: 'complete', content: '请按样表填写苏明德副教授近五年代表性成果。', files: ['学科评估教师简表（演示模板）.docx'] },
    { id: 'm-4', role: 'assistant', status: 'complete', content: '已完成两处可编辑字段回填，签字审批栏保持只读未改动。', sources: ['SRC-F8', 'SRC-W108'] },
   ],
  },
 };

 const PROPOSALS = [
  { id: 'demo-prop-1', kind: 'field_update', database: 'alumni', record_id: 'alumni:9', record_name: '孟安澜', field: '任职单位', before: '待核实', after: '江海大学社会学院（虚构示例）', reason: 'https://example.org/pku-soc-demo/notice · 2026-12-06 · 界面演示待审修订样例', status: 'pending', created_at: Math.floor(Date.now() / 1000) - 3600 },
 ];

 function okJson(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json;charset=utf-8' } });
 }
 function errJson(message, status = 400) {
  return okJson({ error: message }, status);
 }

 function sortOptionsFor(db) {
  if (db === 'faculty') return [{ id: 'pku_official', label: '官网顺序（职称＋姓氏拼音）' }, { id: 'name_asc', label: '按姓氏拼音（A–Z）' }];
  if (db === 'alumni') return [{ id: 'name_asc', label: '按姓氏拼音（A–Z）' }];
  if (db === 'works' || db === 'benchmark_articles') return [{ id: 'year_desc', label: '按年份（由新到旧）' }, { id: 'year_asc', label: '按年份（由旧到新）' }];
  return [{ id: 'name_asc', label: '按姓名拼音／字母' }];
 }

 function queryLocalRecords(db, params) {
  const entry = DB_MAP[db];
  if (!entry) return errJson('数据库不存在', 404);
  const query = (params.get('query') || '').trim();
  const qLower = query.toLowerCase();
  const category = (params.get('category') || '').trim();
  const sortOptions = sortOptionsFor(db);
  const reqSort = (params.get('sort') || '').trim();
  const sort = sortOptions.some(o => o.id === reqSort) ? reqSort : sortOptions[0].id;
  const match = (params.get('match') || 'all').trim();
  const roleParam = (params.get('role') || 'all').trim();
  const role = PROJECT_ROLE_GROUPS.includes(roleParam) ? roleParam : 'all';
  const connParam = (params.get('connection') || 'all').trim();
  const connection = EXPERT_CONNECTION_GROUPS.includes(connParam) ? connParam : 'all';
  const rawPage = params.get('page');
  const page = rawPage === null || rawPage === '' ? 1 : Number(rawPage);
  if (!Number.isInteger(page) || page < 1) return errJson('参数 page 须为不小于 1 的整数', 400);
  const rawPageSize = params.get('page_size');
  const pageSize = rawPageSize === null || rawPageSize === '' ? 20 : Number(rawPageSize);
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) return errJson('参数 page_size 须为 1 至 50 之间的整数', 400);

  let categories = [];
  if (db === 'alumni') {
   const present = new Set(entry.rows.map(r => classifyAlumniOccupation(r.values['职业'])));
   categories = ALUMNI_OCCUPATION_GROUPS.filter(g => present.has(g));
  } else if (db === 'works') {
   categories = [...new Set(entry.rows.map(r => r.values['成果类型']).filter(Boolean))];
  } else if (db === 'faculty') {
   categories = [...new Set(entry.rows.map(r => r.values['官网人员分类']).filter(Boolean))];
  } else if (db === 'experts') {
   const present = new Set(entry.rows.map(r => r._title_group || classifyExpertTitle(r.values['职称类别'])));
   categories = EXPERT_TITLE_GROUPS.filter(g => present.has(g));
  } else if (db === 'benchmarks') {
   const tags = [];
   for (const r of entry.rows) {
    for (const t of (r._research_tags || [])) { if (t && !tags.includes(t)) tags.push(t); }
   }
   categories = tags;
  }

  let filtered = entry.rows.map(r => ({ ...r }));
  if (category) {
   filtered = filtered.filter(r => {
    if (db === 'alumni') return classifyAlumniOccupation(r.values['职业']) === category;
    if (db === 'works') return r.values['成果类型'] === category;
    if (db === 'faculty') return r.values['官网人员分类'] === category;
    if (db === 'experts') return (r._title_group || classifyExpertTitle(r.values['职称类别'])) === category;
    if (db === 'benchmarks') return Array.isArray(r._research_tags) && r._research_tags.includes(category);
    return true;
   });
  }

  let matchCounts = null;
  if (query) {
   const matched = [];
   let ownerCount = 0;
   let mentionCount = 0;
   for (const r of filtered) {
    const vals = r.values || {};
    const ownerField = db === 'works' ? '教师' : db === 'benchmark_articles' ? '姓名' : null;
    if (ownerField) {
     const ownerText = String(vals[ownerField] || '').toLowerCase();
     const isOwner = ownerText.includes(qLower);
     let hitField = '';
     for (const [k, v] of Object.entries(vals)) {
      if (k !== ownerField && String(v || '').toLowerCase().includes(qLower)) { hitField = k; break; }
     }
     if (isOwner) {
      ownerCount++;
      matched.push({ ...r, _match_kind: 'owner' });
     } else if (hitField) {
      mentionCount++;
      matched.push({ ...r, _match_kind: 'mention', _match_field: hitField });
     }
    } else {
     const allText = Object.values(vals).join(' ').toLowerCase();
     if (allText.includes(qLower)) matched.push(r);
    }
   }
   if (db === 'works' || db === 'benchmark_articles') {
    matchCounts = { all: ownerCount + mentionCount, owner: ownerCount, mention: mentionCount };
    filtered = match === 'owner' ? matched.filter(r => r._match_kind === 'owner') : match === 'mention' ? matched.filter(r => r._match_kind === 'mention') : matched;
   } else {
    filtered = matched;
   }
  }

  let projectRoleCounts = null;
  if (db === 'works' && category === '科研项目') {
   projectRoleCounts = { all: filtered.length };
   for (const rk of PROJECT_ROLE_GROUPS) {
    projectRoleCounts[rk] = filtered.filter(r => (r._project_role || classifyProjectRole(r)) === rk).length;
   }
   if (role !== 'all') {
    filtered = filtered.filter(r => (r._project_role || classifyProjectRole(r)) === role);
   }
  }

  let connectionCounts = null;
  if (db === 'experts') {
   connectionCounts = { all: filtered.length };
   for (const cg of EXPERT_CONNECTION_GROUPS) {
    connectionCounts[cg] = filtered.filter(r => classifyExpertConnection(r) === cg).length;
   }
   if (connection !== 'all') {
    filtered = filtered.filter(r => classifyExpertConnection(r) === connection);
   }
  }

  if (sort === 'pku_official' && db === 'faculty') {
   filtered.sort((a, b) => (a._pkuRank[0] - b._pkuRank[0]) || a._pkuRank[1].localeCompare(b._pkuRank[1]));
  } else if (sort === 'name_asc') {
   filtered.sort((a, b) => String(a._py || a.values['姓名'] || a.values['教师'] || '').localeCompare(String(b._py || b.values['姓名'] || b.values['教师'] || '')));
  } else if (sort === 'year_asc') {
   filtered.sort((a, b) => (parseInt(a.values['年份'] || '9999', 10) || 9999) - (parseInt(b.values['年份'] || '9999', 10) || 9999) || a._row - b._row);
  } else if (sort === 'year_desc') {
   filtered.sort((a, b) => (parseInt(b.values['年份'] || '0', 10) || 0) - (parseInt(a.values['年份'] || '0', 10) || 0) || a._row - b._row);
  }

  const total = filtered.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, pages);
  const slice = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const out = {
   database: db,
   records: slice,
   total,
   page: safePage,
   pages,
   categories,
   sort,
   sort_options: sortOptionsFor(db),
   match,
   readonly: true,
   fields: Object.keys(entry.rows[0]?.values || {}),
  };
  if (matchCounts) out.match_counts = matchCounts;
  if (projectRoleCounts) {
   out.role = role;
   out.project_role_counts = projectRoleCounts;
  }
  if (connectionCounts) {
   out.connection = connection;
   out.connection_counts = connectionCounts;
  }
  return okJson(out);
 }

 function taskSummary(t) {
  return { id: t.id, instruction: t.instruction, state: t.state, approved: t.approved, archived: t.archived, revision: t.revision, templates: (t.templates || []).length, chat_id: t.chat_id };
 }

 function sessionSummary(s) {
  return { id: s.id, title: s.title, task_id: s.task_id, state: s.state, archived: !!s.archived, pending: !!s.pending };
 }

 function buildDemoReply(instruction, task = null) {
  const clean = String(instruction || '').trim() || String(task?.instruction || '').trim() || '按默认演示口径整理材料';
  const taskInstr = String(task?.instruction || '');
  const hitFac = FACULTY.find(f => clean.includes(f.values['教师']))
   || FACULTY.find(f => taskInstr.includes(f.values['教师']))
   || FACULTY[0];
  const name = hitFac.values['教师'];
  const relWorks = WORKS.filter(w => w.values['教师'] === name);
  const sources = { ['SRC-' + hitFac._id]: { database: 'faculty', sheet: hitFac._sheet, row: hitFac._row, values: hitFac.values } };
  const sids = ['SRC-' + hitFac._id];
  relWorks.slice(0, 3).forEach(w => {
   const sid = 'SRC-' + w._id;
   sources[sid] = { database: 'works', sheet: w._sheet, row: w._row, values: w.values };
   sids.push(sid);
  });
  let templateEdits = [];
  if (task?.templates?.length) {
   const prev = Array.isArray(task.result?.template_edits) ? task.result.template_edits : [];
   if (prev.length && prev.every(e => task.templates.some(t => t.id === e.file_id))) {
    templateEdits = structuredClone(prev);
   } else {
    const firstTpl = task.templates[0];
    const leadWork = relWorks[0];
    templateEdits = [
     { file_id: firstTpl.id, target: firstTpl.items?.[0]?.target || '模板正文位置 1', label: '姓名与职称', before: '', after: `${name}（${hitFac.values['官网职称']}）`, reason: `依据演示教师名录第 ${hitFac._row} 行填写`, sources: ['SRC-' + hitFac._id] },
     ...(leadWork ? [{ file_id: firstTpl.id, target: firstTpl.items?.[1]?.target || '模板正文位置 2', label: '代表性成果', before: '', after: `《${leadWork.values['题名/项目/任职机构']}》，${leadWork.values['刊物/出版社/项目来源/颁奖机构']}（${leadWork.values['年份']}）`, reason: `依据演示成果总表第 ${leadWork._row} 行填写`, sources: ['SRC-' + leadWork._id] }] : []),
    ];
   }
  }
  const material = {
   title: `${name}相关材料草稿（静态演示样例）`,
   sections: [
    { heading: '一、办理要求摘要', text: `已按本次要求（“${clean.slice(0, 120)}”）在虚构演示库中匹配 ${name}（${hitFac.values['官网职称']}）及其名下 ${relWorks.length} 条成果记录。`, sources: ['SRC-' + hitFac._id] },
    { heading: '二、虚构成果汇总', text: relWorks.map((w, i) => `${i + 1}. 【${w.values['成果类型']}｜${w.values['年份']}】${w.values['题名/项目/任职机构']}（${w.values['刊物/出版社/项目来源/颁奖机构']}）`).join('\n') || '演示库暂无该教师关联条目。', sources: sids.slice(1) },
   ],
   template_edits: templateEdits,
   missing: ['当前为纯静态演示模式生成内容；如需基于真实全系数据库与 DeepSeek API 生成正式材料，请在本机或内网运行服务。'],
   questions: [],
   data_suggestions: [],
   output_checks: ['演示结构校验通过'],
  };
  return { sources, material, reply: `（静态演示模拟）已根据要求检索演示库中 ${name} 的资料并生成候选草稿，你可以点击下方「送入材料预览」或直接在工作台中在线编辑、体验确认流程。` };
 }

 async function handleApi(pathname, searchParams, method, bodyText) {
  let body = {};
  if (bodyText) { try { body = JSON.parse(bodyText); } catch (_) { return errJson('请求 JSON 格式无效', 400); } }

  if (pathname === '/api/local/catalog') {
   return okJson({
    mode: 'static-preview',
    model_enabled: false,
    grain: '纯静态界面演示版：所有数据条目均为虚构样例，用于交互与排版审阅。',
    databases: Object.entries(DB_MAP).map(([id, d]) => ({
     id, label: d.label, available: true, count: d.rows.length, fields: Object.keys(d.rows[0]?.values || {}), sheet: d.sheet, file: d.file, sha256: d.sha256, custom: false, integrated: true, model_fields: [],
    })),
    integrated: {
     available: true,
     file: '虚拟演示整合库（demo_only.sqlite3）',
     schema_version: '0.4.2-demo',
     sha256: SHA_INTEGRATED,
     archive_policy: '本演示页全部条目均为虚构样例，不含真实师生、系友或专家数据。',
     alumni_notice: '演示系友主库与虚拟整合库已同步（含 6 大职业归并分类）；敏感字段（性别、出生年月）默认隐藏。',
    },
   });
  }

  if (pathname === '/api/local/records') return queryLocalRecords(searchParams.get('database') || '', searchParams);

  if (pathname === '/api/local/record') {
   const db = searchParams.get('database') || '';
   const id = searchParams.get('id') || '';
   const entry = DB_MAP[db];
   if (!entry) return errJson('数据库不存在', 404);
   const row = entry.rows.find(r => r._id === id);
   if (!row) return errJson('没有对应记录', 404);
   if (db === 'faculty') {
    const works = WORKS.filter(w => w.values['教师'] === row.values['教师']);
    return okJson({ record: row, works, readonly: true });
   }
   if (db === 'benchmarks') {
    const articles = BENCHMARK_ARTICLES.filter(a => a.values['姓名'] === row.values['姓名']);
    return okJson({ record: row, career_events: row.career_events || [], articles, article_count: articles.length, references: [{ source_use: '演示官方主页', public_url: row.values['官方主页'] }], readonly: true });
   }
   if (db === 'experts') {
    return okJson({ record: row, references: [{ source_use: '演示官方主页', public_url: row.values['官方主页'] }], readonly: true });
   }
   return okJson({ record: row, readonly: true });
  }

  if (pathname === '/api/local/integrated') {
   return okJson({
    schema_version: '0.4.2-demo',
    file: '虚拟演示整合库（demo_only.sqlite3）',
    sha256: SHA_INTEGRATED,
    archive_policy: '纯静态界面演示模式：所有底层表均为虚构样例，不包含任何真实个人数据与经费字段。',
    alumni_notice: '本页面仅供项目负责人与管理员核查底层数据表结构。',
    raw_layer: '演示模式仅展示脱敏/虚构核心表结构。',
    documentation: [{ file: 'DEMO_README.txt', text: '本演示页所有分表均使用虚构样例数据，完整真实库请在本机或内网启动服务后查阅。' }],
    tables: INTEGRATED_TABLES.map(t => ({ id: t.id, label: t.label, group: t.group, count: t.rows.length })),
   });
  }

  if (pathname === '/api/local/integrated-records') {
   const tableId = searchParams.get('table') || '';
   const tbl = INTEGRATED_TABLES.find(t => t.id === tableId);
   if (!tbl) return errJson('数据表不存在', 404);
   const id = searchParams.get('id');
   const q = (searchParams.get('query') || '').trim().toLowerCase();
   let rows = tbl.rows;
   if (id) rows = rows.filter(r => String(r[tbl.key]) === id);
   else if (q) rows = rows.filter(r => Object.values(r).join(' ').toLowerCase().includes(q));
   return okJson({ table: tbl.id, label: tbl.label, key: tbl.key, total: rows.length, page: 1, pages: 1, rows, labels: tbl.labels, display_fields: Object.keys(tbl.labels), id_fields: [tbl.key], hidden_fields: false });
  }

  if (pathname === '/api/business/status' || pathname === '/api/chat/status' || pathname === '/api/model/status') {
   return okJson(connectionState);
  }

  if (pathname === '/api/business/architecture') {
   return okJson({
    model: connectionState,
    tasks: Object.values(TASKS).map(taskSummary),
    flow: ['输入材料要求或上传院系通知 / 空白表格', '系统按要求检索授权资料并生成候选草稿', '在线逐节核对修订并确认版本', '导出 Word 文档与原格式回填表格（完整导表需本机/内网后端）'],
    modules: [
     { id: 'directory', label: '五库联合查询', route: '#faculty', state: 'ready', behavior: '当前以虚构样例演示五库检索、官网排序、系友 6 类职业归并及成果归属拆分。', missing: [] },
     { id: 'standard_forms', label: '成果汇总（标准制表）', route: '#summary', state: 'ready', behavior: '展示《教师近五年成果清单》与《年度科研成果统计表》预览口径（实际文件下载需运行本机服务）。', missing: [] },
     { id: 'workbench', label: '材料办理与模板填报', route: '#business', state: 'ready', behavior: '支持在浏览器内试填要求、模拟起草、在线改稿与确认版本。', missing: [] },
     { id: 'maintenance', label: '数据源与审核维护', route: '#data', state: 'manual_only', behavior: '演示待审修订队列与单机人工审核流程（不改写真实档案）。', missing: [] },
    ],
   });
  }

  if (pathname === '/api/business/standard-forms/summary') {
   return okJson({
    available: true,
    source_file: '虚拟演示整合库（demo_only.sqlite3）',
    source_sha256: SHA_INTEGRATED,
    forms: [
     { id: 'teacher_list', label: '《教师近五年成果清单》', grain: '按教师汇总近五年论文、著作、科研项目（不含经费）、获奖与社会任职明细（演示样例）。', default_start: 2021, default_end: 2025, preview: { people_count: FACULTY.length, selected_count: WORKS.length - 1, unique_work_count: WORKS.length - 3, excluded_missing_time_count: 0, other_categories: { '序言': 1 } } },
     { id: 'annual_stats', label: '《年度科研成果统计表》', grain: '同时列示原表条目数与跨教师合作去重作品数，不含经费敏感项（演示样例）。', default_start: 2021, default_end: 2025, preview: { totals: { '论文条目数': 5, '论文作品数': 4, '著作条目数': 1, '著作作品数': 1, '科研项目条目数': 4, '科研项目作品数': 3, '获奖条目数': 2, '获奖作品数': 2, '社会任职条目数': 1 }, other_categories: { '序言': 1 } } },
    ],
   });
  }

  if (pathname === '/api/business/standard-forms/export' || pathname.endsWith('/export') || pathname.endsWith('/preview')) {
   return errJson(DEMO_NOTICE, 400);
  }

  if (pathname === '/api/business/tasks' && method === 'GET') {
   return okJson(Object.values(TASKS).map(taskSummary));
  }

  if (pathname === '/api/business/tasks' && method === 'POST') {
   const tid = 'demo-task-' + (++taskSeq);
   const instruction = String(body.instruction || '').trim() || '整理演示教师代表性科研成果';
   const templates = Array.isArray(body.templates) ? body.templates.map((t, i) => ({ id: 'tpl-' + tid + '-' + i, name: t.name || '演示模板.docx', kind: String(t.name || '').endsWith('.xlsx') ? 'xlsx' : 'docx', notes: ['静态演示模板占位'], items: [{ target: '模板正文位置 1（姓名与职称）', before: '', editable: true }, { target: '模板正文位置 2（代表性成果）', before: '', editable: true }] })) : [];
   const draftTask = { id: tid, instruction, templates, result: null };
   const built = buildDemoReply(instruction, draftTask);
   TASKS[tid] = {
    id: tid, instruction, workflow: body.workflow || 'general', state: 'review', approved: false, archived: false, revision: 0,
    templates, scope: { databases: ['faculty', 'works'] }, cloud_allowed: true, outdated: false, error: '',
    progress: { detail: '已在浏览器内生成静态演示候选稿' }, chat_id: null, conversation_state: 'complete', candidate_message_id: null, auto_preview_allowed: false,
    sources: built.sources, result: built.material, events: [{ time: '刚刚', text: '在静态演示模式下创建任务并生成虚构草稿' }],
   };
   return okJson(TASKS[tid]);
  }

  const taskMatch = pathname.match(/^\/api\/business\/tasks\/([^/]+)(?:\/([^/]+))?$/);
  if (taskMatch) {
   const tid = decodeURIComponent(taskMatch[1]);
   const act = taskMatch[2] || '';
   const task = TASKS[tid];
   if (!task) return errJson('演示任务不存在', 404);
   if (!act && method === 'GET') return okJson(task);
   if (act === 'template' && method === 'GET') {
    const fid = searchParams.get('file_id');
    const tpl = (task.templates || []).find(t => t.id === fid);
    if (!tpl) return errJson('模板不存在', 404);
    return okJson({ id: tpl.id, name: tpl.name, items: tpl.items, total: tpl.items.length, page: 1, pages: 1, notes: tpl.notes || [] });
   }
   if (act === 'review' && method === 'POST') {
    if (body.result) task.result = body.result;
    task.revision += 1;
    task.approved = !!body.approve;
    task.state = task.approved ? 'approved' : 'review';
    task.progress = { detail: task.approved ? '已确认当前演示版本' : '已保存演示草稿修改' };
    task.events.push({ time: '刚刚', text: task.approved ? `确认第 ${task.revision} 版（静态演示）` : `保存第 ${task.revision} 版修改（静态演示）` });
    return okJson(task);
   }
   if (act === 'cloud-consent' && method === 'POST') {
    task.cloud_allowed = true;
    return okJson(task);
   }
   if (act === 'archive' || act === 'restore') {
    task.archived = act === 'archive';
    return okJson(task);
   }
   if (act === 'clone') {
    const nid = 'demo-task-' + (++taskSeq);
    TASKS[nid] = structuredClone(task);
    TASKS[nid].id = nid;
    TASKS[nid].approved = false;
    TASKS[nid].archived = false;
    TASKS[nid].state = 'review';
    TASKS[nid].revision = 1;
    TASKS[nid].chat_id = null;
    return okJson(TASKS[nid]);
   }
   if (act === 'run' || act === 'cancel') return okJson(task);
  }

  if (pathname === '/api/chat/connection' && method === 'POST') {
   if (String(body.api_key || '').trim()) {
    return errJson('当前为公网纯静态界面演示版，不接收或保存真实 API 密钥；请勿在演示页输入真实密钥，真实接入请在本机或内网服务中配置。', 400);
   }
   const prov = body.provider || 'deepseek';
   if (prov === 'deepseek') {
    const m = body.model || 'deepseek-flash';
    connectionState = { ...connectionState, provider: 'deepseek', model: m, model_label: (m === 'deepseek-v4-pro' ? 'DeepSeek-V4-Pro' : 'DeepSeek-V4.1-Flash') + '（静态演示模拟）', reasoning_effort: body.reasoning_effort || 'high', destination: '纯静态演示模式（DeepSeek 界面预览，不连外网）', configured: true };
   } else if (prov === 'codex') {
    connectionState = { ...connectionState, provider: 'codex', model: body.model || '', codex_model: body.model || '', model_label: (body.model || 'Codex 账号默认模型') + '（静态演示模拟）', reasoning_effort: '', destination: '纯静态演示模式（Codex 界面预览，不连外网）', configured: true };
   } else {
    connectionState = { ...connectionState, provider: 'internal', model: body.model || 'local-demo-model', internal_base_url: body.base_url || 'http://127.0.0.1:11434/v1', internal_model: body.model || 'local-demo-model', model_label: (body.model || '本机模型') + '（静态演示模拟）', reasoning_effort: '', destination: '纯静态演示模式（本机/内网模型界面预览）', configured: true };
   }
   return okJson(connectionState);
  }

  if (pathname === '/api/chat/connection-test' && method === 'POST') {
   return okJson({ status: { ...connectionState, live_call_verified: true }, reply: '静态演示模拟连通校验成功（未发起真实外网请求）' });
  }

  if (pathname === '/api/chat/demo' && method === 'POST') {
   return okJson({ task: TASKS['demo-task-review'], session: SESSIONS['demo-chat-1'], instruction: TASKS['demo-task-review'].instruction });
  }

  if (pathname === '/api/chat/sessions' && method === 'GET') {
   return okJson(Object.values(SESSIONS).map(sessionSummary));
  }

  if (pathname === '/api/chat/sessions' && method === 'POST') {
   const sid = 'demo-chat-' + (++sessionSeq);
   let tid = body.task_id;
   if (!tid || !TASKS[tid]) {
    tid = 'demo-task-' + (++taskSeq);
    TASKS[tid] = { id: tid, instruction: '新演示材料对话', workflow: 'general', state: 'prepared', approved: false, archived: false, revision: 0, templates: [], scope: { databases: ['faculty', 'works'] }, cloud_allowed: true, outdated: false, error: '', progress: { detail: '等待输入要求' }, chat_id: sid, conversation_state: 'idle', candidate_message_id: null, auto_preview_allowed: false, sources: {}, result: null, events: [{ time: '刚刚', text: '新建演示对话' }] };
   } else {
    TASKS[tid].chat_id = sid;
   }
   SESSIONS[sid] = { id: sid, title: TASKS[tid].instruction.slice(0, 24), task_id: tid, owned_task: true, state: 'complete', pending: false, archived: false, cloud_allowed: true, material_revision: TASKS[tid].revision || 1, used_databases: ['faculty', 'works'], scope: { databases: ['faculty', 'works'] }, templates: TASKS[tid].templates || [], sources: TASKS[tid].sources || {}, events: [], messages: [] };
   return okJson(SESSIONS[sid]);
  }

  const chatMatch = pathname.match(/^\/api\/chat\/sessions\/([^/]+)(?:\/([^/]+))?$/);
  if (chatMatch) {
   const sid = decodeURIComponent(chatMatch[1]);
   const act = chatMatch[2] || '';
   const s = SESSIONS[sid];
   if (!s) return errJson('演示对话不存在', 404);
   if (!act && method === 'GET') return okJson(s);
   if (act === 'messages' && method === 'POST') {
    const msgText = String(body.message || '').trim() || '继续生成演示草稿';
    const linkedTask = TASKS[s.task_id] || null;
    const built = buildDemoReply(msgText, linkedTask);
    const uid = 'm-' + Date.now() + '-u';
    const aid = 'm-' + Date.now() + '-a';
    s.messages.push({ id: uid, role: 'user', status: 'complete', content: msgText });
    s.messages.push({ id: aid, role: 'assistant', status: 'complete', content: built.reply, sources: Object.keys(built.sources), material: built.material });
    s.sources = { ...s.sources, ...built.sources };
    s.title = msgText.slice(0, 26);
    if (linkedTask) {
     linkedTask.sources = { ...linkedTask.sources, ...built.sources };
     linkedTask.result = built.material;
     linkedTask.state = 'review';
     linkedTask.approved = false;
     linkedTask.revision = Math.max(1, (linkedTask.revision || 0) + 1);
     s.material_revision = linkedTask.revision;
    }
    return okJson(s);
   }
   if (act === 'apply' && method === 'POST') {
    const m = s.messages.find(x => x.id === body.message_id && x.material);
    if (m && TASKS[s.task_id]) {
     TASKS[s.task_id].result = m.material;
     TASKS[s.task_id].state = 'review';
     TASKS[s.task_id].approved = false;
     TASKS[s.task_id].revision += 1;
     m.applied_revision = TASKS[s.task_id].revision;
     s.material_revision = TASKS[s.task_id].revision;
    }
    return okJson(s);
   }
   if (act === 'archive' || act === 'remove') { s.archived = true; return okJson(s); }
   if (act === 'restore') { s.archived = false; return okJson(s); }
   if (act === 'cancel') return okJson(s);
  }

  if (pathname === '/api/data/maintenance') {
   return okJson({
    datasets: Object.entries(DB_MAP).map(([id, d]) => ({ id, label: d.label, available: true, count: d.rows.length, file: d.file, sha256: d.sha256, custom: false, model_fields: [] })),
    quality: { meaning: '以下统计全部来自虚构演示样例，用于展示数据完整性面板样式。', datasets: [{ database: 'alumni', available: true, count: ALUMNI.length, fields: [{ field: '职业', in_schema: true, recorded: 7, unrecorded: 0, searched_unconfirmed: 0, pending: 1 }] }] },
    conflicts: [],
    watch: { enabled: false, interval_seconds: 60, last_check: Math.floor(Date.now() / 1000) },
    versions: [{ id: 'faculty', label: '教师成果演示表（虚构样例）', observed_at: Math.floor(Date.now() / 1000), sha256: SHA_FACULTY }],
    audit: [{ at: Math.floor(Date.now() / 1000) - 1800, action: 'static_preview_boot', target: 'demo', detail: '纯静态界面演示模式初始化完成（无真实数据写入）' }],
    storage: { path: '浏览器内存（纯静态演示，刷新页面即重置）', database_bytes: 24576 },
   });
  }

  if (pathname === '/api/data/proposals' && method === 'GET') {
   const st = searchParams.get('status') || 'pending';
   const list = st === 'pending' ? PROPOSALS.filter(p => p.status === 'pending') : PROPOSALS.filter(p => p.status !== 'pending');
   return okJson({ total: list.length, page: 1, pages: 1, proposals: list });
  }

  if (pathname === '/api/data/proposals' && method === 'POST') {
   const rec = DB_MAP[body.database]?.rows?.find(r => r._id === body.record_id);
   const p = {
    id: 'demo-prop-' + (++proposalSeq),
    kind: body.kind || 'field_update',
    database: body.database || 'alumni',
    record_id: body.record_id || '',
    record_name: rec?.values?.['姓名'] || rec?.values?.['教师'] || rec?.values?.['成果名称'] || body.record_id || '演示记录',
    field: body.field || '',
    before: body.before || '',
    after: body.after || '',
    reason: body.reason || '',
    status: 'pending',
    created_at: Math.floor(Date.now() / 1000),
   };
   PROPOSALS.unshift(p);
   return okJson(p);
  }

  if (pathname === '/api/data/review' && method === 'POST') {
   const p = PROPOSALS.find(x => x.id === body.id);
   if (!p) return errJson('演示修订建议不存在', 404);
   p.status = body.decision === 'approve' ? 'approved' : 'rejected';
   if (p.status === 'approved' && p.kind !== 'source_check') {
    const row = DB_MAP[p.database]?.rows?.find(r => r._id === p.record_id);
    if (row && row.values && p.field) {
     row.values[p.field] = p.after;
     if (p.database === 'works' && row.values['成果类型'] === '科研项目') {
      row._project_role = classifyProjectRole(row);
     }
     row._maintained = true;
    }
   }
   return okJson(p);
  }

  if (pathname === '/api/data/rollback' && method === 'POST') {
   const orig = PROPOSALS.find(x => x.id === body.id);
   if (!orig) return errJson('原演示修订记录不存在', 404);
   const rb = {
    id: 'demo-prop-' + (++proposalSeq),
    kind: 'field_update',
    database: orig.database,
    record_id: orig.record_id,
    record_name: orig.record_name,
    field: orig.field,
    before: orig.after,
    after: orig.before,
    reason: String(body.reason || '回退至原演示值，待人工再次确认'),
    status: 'pending',
    created_at: Math.floor(Date.now() / 1000),
   };
   PROPOSALS.unshift(rb);
   return okJson(rb);
  }

  if (pathname.startsWith('/api/data/')) {
   return errJson('当前为纯静态界面演示版，本地文件导入与原件版本下载请在本机服务中使用。', 400);
  }

  return errJson('演示接口未定义：' + pathname, 404);
 }

 const nativeFetch = window.fetch ? window.fetch.bind(window) : null;
 window.fetch = async function staticDemoFetch(input, init) {
  const rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
  const u = new URL(rawUrl, window.location.href);
  if (u.pathname.startsWith('/api/')) {
   const method = (init && init.method) || (typeof input !== 'string' && input && input.method) || 'GET';
   const bodyText = init && typeof init.body === 'string' ? init.body : '';
   return handleApi(u.pathname, u.searchParams, String(method).toUpperCase(), bodyText);
  }
  if (u.origin !== new URL(window.location.href).origin) {
   throw new Error('纯静态演示版已阻断外部网络请求');
  }
  if (!nativeFetch) throw new Error('fetch unavailable');
  return nativeFetch(input, init);
 };

 function showStaticNoticeDialog() {
  const dlg = document.getElementById('dialog');
  const title = document.getElementById('dialog-title');
  const body = document.getElementById('dialog-body');
  const actions = document.getElementById('dialog-actions');
  if (dlg && title && body && actions) {
   title.textContent = '纯静态界面演示提示';
   body.innerHTML = `<p>${DEMO_NOTICE}</p>`;
   actions.innerHTML = '<button class="secondary" data-local="close">关闭</button>';
   if (!dlg.open) dlg.showModal();
  }
 }

 function interceptApiLink(e) {
  const a = e.target && e.target.closest ? e.target.closest('a[href^="/api/"]') : null;
  if (!a) return;
  e.preventDefault();
  showStaticNoticeDialog();
 }
 document.addEventListener('click', interceptApiLink);
 document.addEventListener('auxclick', interceptApiLink);

 const SECRET_INPUT_IDS = new Set(['ai-deepseek-key', 'ai-internal-key']);
 const KEY_DISABLED_MSG = '公网演示版已禁用密钥输入（请勿粘贴真实 Key）';
 function lockDemoSecretInputs() {
  for (const id of SECRET_INPUT_IDS) {
   const el = document.getElementById(id);
   if (!el) continue;
   if (el.value) el.value = '';
   el.readOnly = true;
   el.disabled = true;
   el.placeholder = KEY_DISABLED_MSG;
   el.setAttribute('aria-disabled', 'true');
  }
 }
 function syncDemoChrome() {
  if (document.title && !document.title.includes('界面演示版')) {
   document.title = document.title + ' · 界面演示版';
  }
  const footSpan = document.querySelector && document.querySelector('.site-footer > span');
  if (footSpan && footSpan.textContent && !footSpan.textContent.includes('纯静态演示版')) {
   footSpan.textContent = '北京大学社会学系综合事务平台 · 纯静态演示版（虚构样例）';
  }
  lockDemoSecretInputs();
 }

 for (const evt of ['focusin', 'input', 'paste']) {
  document.addEventListener(evt, e => {
   if (e.target && SECRET_INPUT_IDS.has(e.target.id)) {
    if (evt === 'paste') e.preventDefault();
    lockDemoSecretInputs();
   }
  }, true);
 }

 if (typeof MutationObserver !== 'undefined') {
  const observeHost = () => {
   if (!document.body) return;
   syncDemoChrome();
   new MutationObserver(() => syncDemoChrome()).observe(document.body, { childList: true, subtree: true });
  };
  if (document.body) observeHost();
  else document.addEventListener('DOMContentLoaded', observeHost);
 }
 window.addEventListener('hashchange', () => setTimeout(syncDemoChrome, 30));
 document.addEventListener('DOMContentLoaded', () => setTimeout(syncDemoChrome, 60));
})();
