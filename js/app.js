// =============================================
// Kinetic Learning - Router & State
// =============================================

// --- 라우터 ---
const routes = {
  login:       '/index.html',
  dashboard:   '/pages/dashboard.html',
  teamSetup:   '/pages/team-setup.html',
  teamResult:  '/pages/team-result.html',
  matchFormat: '/pages/match-format.html',
  tournament:  '/pages/tournament.html',
  studentManagement: '/pages/student-management.html',
};

function navigate(page) {
  if (routes[page]) {
    window.location.href = routes[page];
  } else {
    console.warn(`[Router] 알 수 없는 페이지: ${page}`);
  }
}

const supabaseClient = window.supabase && window.SUPABASE_CONFIG?.publishableKey
  ? window.supabase.createClient(window.SUPABASE_CONFIG.url, window.SUPABASE_CONFIG.publishableKey)
  : null;

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

// --- 앱 상태 관리 ---
const AppState = {
  workspacePromise: null,
  // 현재 로그인한 교사 정보
  teacher: JSON.parse(sessionStorage.getItem('teacher') || 'null'),

  // 현재 반 정보
  classroom: (() => {
    const saved = sessionStorage.getItem('classroom');
    if (saved) {
      const data = JSON.parse(saved);
      if (!data.students && data.totalStudents) {
        data.students = Array.from({ length: data.totalStudents }, (_, i) => `학생 ${i + 1}`);
      } else if (!data.students) {
        data.students = [];
      }
      return data;
    }
    return { name: '나의 반', students: [] };
  })(),

  // 팀 배정 설정
  teamConfig: JSON.parse(sessionStorage.getItem('teamConfig') || JSON.stringify({
    teamCount: 4,
    genderBalance: 'random',
  })),

  // 배정된 팀 결과
  teams: JSON.parse(sessionStorage.getItem('teams') || 'null'),

  // 경기 결과
  matchResults: JSON.parse(sessionStorage.getItem('matchResults') || '[]'),

  // 팀 통계 (순위용)
  teamsStats: JSON.parse(sessionStorage.getItem('teamsStats') || '{}'),

  // 최근 활동 내역
  activities: JSON.parse(sessionStorage.getItem('activities') || '[]'),

  // 선택된 경기 방식
  matchFormat: sessionStorage.getItem('matchFormat') || null,

  // 패자부활전 여부
  isDoubleElim: JSON.parse(sessionStorage.getItem('isDoubleElim') || 'false'),

  // 상태 저장
  save(key, value) {
    this[key] = value;
    sessionStorage.setItem(key, JSON.stringify(value));
    
    // 만약 teams가 새로 저장되면 통계도 초기화 및 활동 기록
    if (key === 'teams' && value) {
      const stats = {};
      value.forEach(team => {
        stats[team.name] = { wins: 0, losses: 0, draws: 0, points: 0 };
      });
      this.save('teamsStats', stats);
      this.save('matchResults', []);
      this.logActivity('group', `${value.length}개의 새로운 팀이 배정되었습니다.`);
    }
  },

  // 활동 기록
  logActivity(icon, message) {
    const activities = [...this.activities];
    activities.unshift({
      icon,
      message,
      time: new Date().toISOString()
    });
    // 최대 10개까지만 유지
    if (activities.length > 10) activities.pop();
    this.save('activities', activities);
  },

  // 결과 기록 및 순위 업데이트
  recordResult(matchId, team1Name, team2Name, result) {
    // result: 'win1', 'win2', 'draw'
    const results = [...this.matchResults];
    const existingIdx = results.findIndex(r => r.id === matchId);
    
    let activityMsg = '';
    if (result === 'win1') activityMsg = `${team1Name} 팀이 승리했습니다.`;
    else if (result === 'win2') activityMsg = `${team2Name} 팀이 승리했습니다.`;
    else activityMsg = `${team1Name} vs ${team2Name} 경기가 무승부로 종료되었습니다.`;

    if (existingIdx > -1) {
      // 기존 결과 취소 (기존 점수 차감)
      this.updateStatsFromResult(results[existingIdx], -1);
      results[existingIdx] = { id: matchId, team1: team1Name, team2: team2Name, result };
    } else {
      results.push({ id: matchId, team1: team1Name, team2: team2Name, result });
    }
    
    this.logActivity('sports_score', activityMsg);
    
    // 새로운 결과 반영 (점수 가산)
    this.updateStatsFromResult({ id: matchId, team1: team1Name, team2: team2Name, result }, 1);
    this.save('matchResults', results);
  },

  updateStatsFromResult(match, multiplier) {
    const stats = { ...this.teamsStats };
    const { team1, team2, result } = match;
    
    if (!stats[team1]) stats[team1] = { wins: 0, losses: 0, draws: 0, points: 0 };
    if (!stats[team2]) stats[team2] = { wins: 0, losses: 0, draws: 0, points: 0 };

    if (result === 'win1') {
      stats[team1].wins += (1 * multiplier);
      stats[team1].points += (3 * multiplier);
      stats[team2].losses += (1 * multiplier);
    } else if (result === 'win2') {
      stats[team2].wins += (1 * multiplier);
      stats[team2].points += (3 * multiplier);
      stats[team1].losses += (1 * multiplier);
    } else if (result === 'draw') {
      stats[team1].draws += (1 * multiplier);
      stats[team1].points += (1 * multiplier);
      stats[team2].draws += (1 * multiplier);
      stats[team2].points += (1 * multiplier);
    }
    
    this.save('teamsStats', stats);
  },

  // 로그인 처리
  login(teacherInfo) {
    this.save('teacher', teacherInfo);
    navigate('dashboard');
  },

  // 로그아웃
  async logout() {
    if (supabaseClient) await supabaseClient.auth.signOut();
    sessionStorage.clear();
    navigate('login');
  },

  async requireTeacher() {
    if (!supabaseClient) throw new Error('Supabase 설정이 아직 완료되지 않았습니다.');
    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      window.location.replace('/index.html');
      return null;
    }
    this.teacher = {
      id: user.id,
      email: user.email,
      name: user.is_anonymous ? '체험 선생님' : (user.user_metadata?.name || user.email?.split('@')[0] || '선생님'),
      isAnonymous: Boolean(user.is_anonymous),
    };
    sessionStorage.setItem('teacher', JSON.stringify(this.teacher));
    return user;
  },

  async hydrateWorkspace() {
    if (this.workspacePromise) return this.workspacePromise;
    this.workspacePromise = (async () => {
      const user = await this.requireTeacher();
      if (!user) return null;
      const { data: classrooms, error } = await supabaseClient
        .from('classrooms').select('*').order('created_at').limit(1);
      if (error) throw error;
      let classroom = classrooms[0];
      if (!classroom) {
        const { data, error: createError } = await supabaseClient
          .from('classrooms').insert({ owner_id: user.id, name: '나의 첫 번째 반' }).select().single();
        if (createError) throw createError;
        classroom = data;
      }
      const { data: students, error: studentError } = await supabaseClient
        .from('students').select('id, name, created_at').eq('classroom_id', classroom.id).order('created_at');
      if (studentError) throw studentError;
      this.classroom = { ...classroom, students: students || [] };
      sessionStorage.setItem('classroom', JSON.stringify(this.classroom));
      return this.classroom;
    })();
    try {
      return await this.workspacePromise;
    } catch (error) {
      this.workspacePromise = null;
      throw error;
    }
  },

  async addStudent(name) {
    const normalizedName = name.trim();
    if (!normalizedName) throw new Error('학생 이름을 입력해주세요.');
    const { data, error } = await supabaseClient
      .from('students').insert({ classroom_id: this.classroom.id, name: normalizedName }).select().single();
    if (error) throw error;
    this.classroom.students = [...this.classroom.students, data];
    sessionStorage.setItem('classroom', JSON.stringify(this.classroom));
    return data;
  },

  async removeStudent(studentId) {
    const { error } = await supabaseClient.from('students').delete().eq('id', studentId);
    if (error) throw error;
    this.classroom.students = this.classroom.students.filter(student => student.id !== studentId);
    sessionStorage.setItem('classroom', JSON.stringify(this.classroom));
  },

  async updateWorkspaceSettings({ classroomName, teacherName }) {
    const normalizedClassroomName = classroomName.trim();
    const normalizedTeacherName = teacherName.trim();
    if (!normalizedClassroomName) throw new Error('반 이름을 입력해주세요.');
    if (!normalizedTeacherName) throw new Error('표시 이름을 입력해주세요.');

    const { data: classroom, error: classroomError } = await supabaseClient
      .from('classrooms')
      .update({ name: normalizedClassroomName })
      .eq('id', this.classroom.id)
      .select()
      .single();
    if (classroomError) throw classroomError;

    const { data: authData, error: authError } = await supabaseClient.auth.updateUser({
      data: { name: normalizedTeacherName },
    });
    if (authError) throw authError;

    this.classroom = { ...this.classroom, ...classroom };
    this.teacher = { ...this.teacher, name: normalizedTeacherName };
    sessionStorage.setItem('classroom', JSON.stringify(this.classroom));
    sessionStorage.setItem('teacher', JSON.stringify(this.teacher));
    return { classroom: this.classroom, teacher: this.teacher, user: authData.user };
  },

  async saveTeamSession(teams) {
    const { error } = await supabaseClient.from('team_sessions').insert({
      owner_id: this.teacher.id,
      classroom_id: this.classroom.id,
      teams,
      team_count: teams.length,
    });
    if (error) throw error;
  },
};

// --- 공통 컴포넌트 로더 ---
async function loadComponent(selector, htmlPath) {
  const el = document.querySelector(selector);
  if (!el) return;
  try {
    const res = await fetch(htmlPath);
    if (!res.ok) throw new Error(`컴포넌트 로드 실패: ${htmlPath}`);
    el.innerHTML = await res.text();
    // 로드 후 현재 페이지에 맞게 하단 탭 활성화
    highlightActiveTab();
  } catch (e) {
    console.warn(e.message);
  }
}

// 현재 URL에 맞게 하단 탭바 활성화
function highlightActiveTab() {
  const path = window.location.pathname;
  document.querySelectorAll('[data-nav]').forEach(btn => {
    const target = btn.dataset.nav;
    const isActive = path.includes(target);
    btn.classList.toggle('text-primary', isActive);
    btn.classList.toggle('text-on-surface-variant', !isActive);
  });
}
