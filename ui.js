// ui.js - logic for rendering the Affi overlay

function createGitHubLink(username, statusClass) {
  const a = document.createElement('a');
  a.href = `https://github.com/${username}`;
  a.target = '_blank';
  a.innerText = username;
  a.className = 'affi-link';
  if (statusClass) a.classList.add(statusClass);
  return a;
}

// Groups ["Chair (apps)", "Tech Lead (cli)", "Chair (steering)"] into
// [["Chair", "apps, steering"], ["Tech Lead", "cli"]], keeping first-seen order.
function groupRoles(roles) {
  const groups = [];
  roles.forEach(role => {
    const m = role.match(/^(.*?)\s*\((.*)\)\s*$/);
    const kind = m ? m[1] : role;
    const scope = m ? m[2] : '';
    let group = groups.find(g => g[0] === kind);
    if (!group) {
      group = [kind, []];
      groups.push(group);
    }
    if (scope) group[1].push(scope);
  });
  return groups.map(([kind, scopes]) => [kind, scopes.join(', ')]);
}

function createStatsSpan(repoStats, globalStats, affiliation, roles) {
  const span = document.createElement('span');
  span.className = 'affi-stats';

  // Affiliation - only add if we have it
  if (affiliation && affiliation !== 'Unknown') {
      const affiSpan = document.createElement('span');
      affiSpan.className = 'affi-affiliation-text';
      affiSpan.textContent = affiliation;
      span.appendChild(affiSpan);
  }

  // Roles - one tag per kind of role, listing the groups it covers
  if (roles && roles.length > 0) {
      const roleSpan = document.createElement('span');
      roleSpan.className = 'affi-role-text';
      roleSpan.title = roles.join('\n');
      groupRoles(roles).forEach(([kind, scopes]) => {
          const tag = document.createElement('span');
          tag.className = 'affi-role';
          const kindEl = document.createElement('span');
          kindEl.className = 'affi-role-kind';
          kindEl.textContent = kind;
          tag.appendChild(kindEl);
          if (scopes) tag.appendChild(document.createTextNode(' ' + scopes));
          roleSpan.appendChild(tag);
      });
      span.appendChild(roleSpan);
  }

  // Stats - always add the span, but CSS will control its text visibility
  const statsTextSpan = document.createElement('span');
  statsTextSpan.className = 'affi-stats-text';
  const getVal = (s, key) => (s && s[key] !== undefined) ? s[key] : '?';
  const rPRs = getVal(repoStats, 'pr_comments');
  const rDS = getVal(repoStats, 'devstats_score');
  const gPRs = getVal(globalStats, 'pr_comments');
  const gDS = getVal(globalStats, 'devstats_score');
  statsTextSpan.title =
      `This repo: ${rDS} commits, ${rPRs} PR comments\n` +
      `All Kubernetes repos: ${gDS} commits, ${gPRs} PR comments`;
  const addStat = (scope, commits, comments) => {
      const group = document.createElement('span');
      group.className = 'affi-stat';
      const label = document.createElement('span');
      label.className = 'affi-stat-scope';
      label.textContent = scope;
      const nums = document.createElement('span');
      nums.className = 'affi-stat-nums';
      nums.textContent = `${commits} / ${comments}`;
      group.appendChild(label);
      group.appendChild(nums);
      statsTextSpan.appendChild(group);
  };
  addStat('repo', rDS, rPRs);
  addStat('all', gDS, gPRs);
  span.appendChild(statsTextSpan);

  return span;
}

// One maintainer: a handle column (keeps the YAML "- " prefix) and an
// annotation column that wraps on its own, so long roles never widen the panel.
function createPersonRow(prefix, username, ctx, isEmeritus) {
  const row = document.createElement('div');
  row.className = 'affi-person';

  const handle = document.createElement('span');
  handle.className = 'affi-person-handle';
  handle.appendChild(document.createTextNode(prefix));

  const lower = username.toLowerCase();
  const rStat = ctx.userStats[lower];
  const gStat = ctx.globalStats[lower];
  const affiliation = ctx.userAffiliations[lower];
  const roles = ctx.userRoles[lower];

  const link = createGitHubLink(username, getContributorStatus(rStat, gStat));
  if (isEmeritus) link.classList.add('affi-emeritus');
  handle.appendChild(link);
  row.appendChild(handle);

  if (rStat || gStat || affiliation || roles) {
      row.appendChild(createStatsSpan(rStat, gStat, affiliation, roles));
  }
  return row;
}

function createChevronButton(label, expanded) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'affi-chevron';
  btn.setAttribute('aria-label', label);
  btn.setAttribute('aria-expanded', String(expanded));
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '12');
  svg.setAttribute('height', '12');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('fill', 'currentColor');
  path.setAttribute('d', 'M6.22 3.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L9.94 8 6.22 4.28a.75.75 0 0 1 0-1.06Z');
  svg.appendChild(path);
  btn.appendChild(svg);
  return btn;
}

function getContributorStatus(rStat, gStat) {
  if (!rStat && !gStat) return '';

  const rComments = rStat ? (rStat.pr_comments || 0) : 0;
  const rDev = rStat ? (rStat.devstats_score || 0) : 0;
  const gComments = gStat ? (gStat.pr_comments || 0) : 0;
  const gDev = gStat ? (gStat.devstats_score || 0) : 0;
  
  // Completely inactive across all tracked repos
  if (gComments === 0 && gDev === 0) return 'affi-user-zero';
  
  // Locally inactive but globally active (high global score)
  if (rComments === 0 && rDev === 0 && (gComments >= 50 || gDev >= 100)) {
      return 'affi-user-locally-inactive';
  }

  // Low local activity
  if (rComments < 10) return 'affi-user-low';
  
  // Highly active locally
  if (rComments >= 50) return 'affi-user-active';
  
  return '';
}

function renderAffiOverlay(container, hierarchy, aliases, githubBlobUrl, statsData, repoPath) {
  // Find matching repo in additive structure
  const cleanRepoPath = repoPath.replace(/\/$/, "");
  const matchingKey = (statsData && statsData.repositories)
      ? Object.keys(statsData.repositories).find(k => k.toLowerCase().replace(/\/$/, "") === cleanRepoPath)
      : null;
  const matchingRepo = matchingKey ? statsData.repositories[matchingKey] : null;
  let userStats = matchingRepo ? (matchingRepo.users || {}) : {};

  // Access global affiliations and roles
  const userAffiliations = statsData ? (statsData.users_affiliation || {}) : {};
  const userRoles = statsData ? (statsData.users_roles || {}) : {};

  // Calculate global stats across all repos and find latest date
  let latestDate = '';
  const globalStats = {};
  if (statsData && statsData.repositories) {
      Object.values(statsData.repositories).forEach(repo => {
          if (repo.date_generated && (!latestDate || repo.date_generated > latestDate)) {
              latestDate = repo.date_generated;
          }
          if (repo.users) {
              Object.entries(repo.users).forEach(([user, stats]) => {
                  if (!globalStats[user]) {
                      globalStats[user] = { pr_comments: 0, devstats_score: 0 };
                  }
                  globalStats[user].pr_comments += (stats.pr_comments || 0);
                  globalStats[user].devstats_score += (stats.devstats_score || 0);
              });
          }
      });
  }

  const overlayDiv = document.createElement('div');
  overlayDiv.className = 'affi-overlay affi-overlay-instance';

  if (aliases && aliases._parseError) {
    const warnDiv = document.createElement('div');
    warnDiv.className = 'affi-parse-error';
    warnDiv.textContent = 'Affi: OWNERS_ALIASES could not be parsed' +
      (aliases._parseErrorMessage ? `: ${aliases._parseErrorMessage}` : '.');
    overlayDiv.appendChild(warnDiv);
  }
  
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'affi-toggle';
  toggle.textContent = 'Affi';
  toggle.title = 'Show or hide the Affi panel';
  toggle.onclick = (e) => {
      e.stopPropagation();
      overlayDiv.classList.toggle('affi-collapsed');
  };

  const header = document.createElement('div');
  header.className = 'affi-header';
  const titleEl = document.createElement('div');
  titleEl.className = 'affi-title';
  titleEl.textContent = 'OWNERS hierarchy';
  const repoEl = document.createElement('div');
  repoEl.className = 'affi-repo';
  repoEl.textContent = (matchingKey || repoPath).replace(/\/$/, '');
  header.appendChild(titleEl);
  header.appendChild(repoEl);

  const contentDiv = document.createElement('div');
  contentDiv.className = 'affi-content';

  const personCtx = { userStats, globalStats, userAffiliations, userRoles };

  hierarchy.files.forEach((file, index) => {
    const isLast = index === hierarchy.files.length - 1;

    const fileSection = document.createElement('div');
    fileSection.className = 'affi-file-section';
    if (!isLast) fileSection.classList.add('affi-file-collapsed');
    // Each level nests under its parent folder
    fileSection.style.setProperty('--affi-depth', index);

    const pathRow = document.createElement('div');
    pathRow.className = 'affi-path-row';

    const toggleBtn = createChevronButton(`Show ${file.path} OWNERS`, isLast);
    toggleBtn.classList.add('affi-tree-action');
    toggleBtn.onclick = () => {
        const isCollapsed = fileSection.classList.toggle('affi-file-collapsed');
        toggleBtn.setAttribute('aria-expanded', String(!isCollapsed));
    };
    pathRow.appendChild(toggleBtn);

    // Folder name: show relative to previous
    const folderSpan = document.createElement('span');
    folderSpan.className = 'affi-folder-name';
    if (file.path === '/') {
        folderSpan.textContent = '/';
    } else {
        const prevPath = index > 0 ? hierarchy.files[index-1].path : '';
        let relPath = file.path;
        if (prevPath && prevPath !== '/' && file.path.startsWith(prevPath)) {
            relPath = file.path.substring(prevPath.length);
            if (relPath.startsWith('/')) relPath = relPath.substring(1);
        } else if (prevPath === '/' && file.path.startsWith('/')) {
            relPath = file.path.substring(1);
        }
        folderSpan.textContent = relPath + (relPath.endsWith('/') ? '' : '/');
    }
    folderSpan.onclick = () => toggleBtn.click();
    pathRow.appendChild(folderSpan);

    // Pale OWNERS label
    const ownersLabel = document.createElement('span');
    ownersLabel.className = 'affi-owners-label';
    ownersLabel.textContent = 'OWNERS';
    pathRow.appendChild(ownersLabel);

    // Ignored tag logic: if ANY subsequent file has no_parent_owners, this one is ignored
    let isIgnored = false;
    for (let j = index + 1; j < hierarchy.files.length; j++) {
        if (shouldTruncate(hierarchy.files[j].content)) {
            isIgnored = true;
            break;
        }
    }

    if (isIgnored) {
        fileSection.classList.add('affi-file-ignored');
        const ignoredTag = document.createElement('span');
        ignoredTag.className = 'affi-ignored-tag';
        ignoredTag.textContent = 'ignored';
        ignoredTag.title = 'A folder below sets no_parent_owners: true, so this file does not apply here.';
        pathRow.appendChild(ignoredTag);
    }

    // Open link
    const openLink = document.createElement('a');
    openLink.className = 'affi-open-link';
    openLink.textContent = 'Open';
    const relativePath = file.path === '/' ? '' : (file.path.startsWith('/') ? file.path : '/' + file.path);
    openLink.href = `${githubBlobUrl}${relativePath}/OWNERS`;
    openLink.title = `Open ${relativePath || ''}/OWNERS on GitHub`;
    pathRow.appendChild(openLink);

    fileSection.appendChild(pathRow);

    const fileBody = document.createElement('div');
    fileBody.className = 'affi-file-body';

    fileSection.appendChild(fileBody);

    const lines = file.content.split('\n');
    let inEmeritusSection = false;
    let inLabelsSection = false;
    lines.forEach(line => {
      const lineDiv = document.createElement('div');
      lineDiv.className = 'affi-line';
      
      if (line.trim() === '') {
          lineDiv.textContent = ' ';
          fileBody.appendChild(lineDiv);
          return;
      }

      const analysis = analyzeOwnersLine(line);
      
      // Tracking section state
      const isTopLevelKey = !line.startsWith(" ") && !line.startsWith("-") && line.includes(":");
      
      if (analysis.isEmeritusBlock) {
          inEmeritusSection = true;
          inLabelsSection = false;
      } else if (analysis.isLabelsBlock) {
          inLabelsSection = true;
          inEmeritusSection = false;
      } else if (isTopLevelKey) {
          inEmeritusSection = false;
          inLabelsSection = false;
      }

      if (!analysis.isComment && (analysis.isListItem || analysis.isAliasKey) && !inLabelsSection && !analysis.isLabelsBlock) {
        // Tokens collect into the handle column; a maintainer's annotations
        // and an alias's member list follow it.
        const handle = document.createElement('span');
        handle.className = 'affi-person-handle';
        lineDiv.appendChild(handle);
        const after = [];
        const emeritus = inEmeritusSection;

        analysis.tokens.forEach(part => {
          const partLower = part.toLowerCase();
          if (aliases[part]) {
            lineDiv.classList.add('affi-alias-line');
            const btn = createChevronButton(`Show members of ${part}`, false);
            btn.classList.add('affi-expand-btn');

            const span = document.createElement('span');
            span.className = 'affi-alias';
            span.textContent = part;

            const list = document.createElement('div');
            list.className = 'affi-expanded-list';
            aliases[part].forEach(member => {
              list.appendChild(createPersonRow(`${analysis.subIndent}- `, member, personCtx, emeritus));
            });
            after.push(list);

            const setExpanded = (expanded) => {
              list.hidden = !expanded;
              btn.setAttribute('aria-expanded', String(expanded));
            };
            btn.onclick = (e) => {
              e.stopPropagation();
              setExpanded(list.hidden);
            };
            span.onclick = btn.onclick;

            handle.appendChild(btn);
            handle.appendChild(span);
            const count = document.createElement('span');
            count.className = 'affi-alias-count';
            count.textContent = String(aliases[part].length);
            count.title = `${aliases[part].length} members`;
            handle.appendChild(count);

            // Expanded on load
            setExpanded(true);
          } else if (!part.startsWith('#') && analysis.isListItem && part.match(/^[\w-]+$/) && part !== '-') {
            lineDiv.classList.add('affi-person');
            const rStat = userStats[partLower];
            const gStat = globalStats[partLower];
            const affiliation = userAffiliations[partLower];
            const roles = userRoles[partLower];
            const link = createGitHubLink(part, getContributorStatus(rStat, gStat));
            if (emeritus) link.classList.add('affi-emeritus');
            handle.appendChild(link);
            if (rStat || gStat || affiliation || roles) {
                after.push(createStatsSpan(rStat, gStat, affiliation, roles));
            }
          } else if (part.startsWith('#')) {
            const comment = document.createElement('span');
            comment.className = 'affi-comment';
            comment.textContent = part;
            handle.appendChild(comment);
          } else {
            handle.appendChild(document.createTextNode(part));
          }
        });
        after.forEach(el => lineDiv.appendChild(el));
      } else if (analysis.isComment) {
        lineDiv.classList.add('affi-comment');
        lineDiv.textContent = line;
      } else {
        lineDiv.textContent = line;
      }
      fileBody.appendChild(lineDiv);
    });
    contentDiv.appendChild(fileSection);
  });

  // Button Bar
  const buttonBar = document.createElement('div');
  buttonBar.className = 'affi-button-bar';

  buttonBar.setAttribute('role', 'group');
  buttonBar.setAttribute('aria-label', 'Details to show next to each maintainer');

  const barLabel = document.createElement('span');
  barLabel.className = 'affi-button-bar-label';
  barLabel.textContent = 'Show';
  buttonBar.appendChild(barLabel);

  const createToggle = (label, title) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'affi-toggle-btn';
      b.textContent = label;
      if (title) b.title = title;
      return b;
  };

  const targetClasses = ['affi-show-stats', 'affi-show-affiliations', 'affi-show-roles'];
  const btnStats = createToggle('Activity', 'Commits / PR comments in this repo and in all Kubernetes repos');
  const btnAffi = createToggle('Company', 'Company affiliation from CNCF gitdm');
  const btnRoles = createToggle('Roles', 'SIG chair and tech lead roles from sigs.yaml');
  const btnAll = createToggle('All');
  btnAll.classList.add('affi-toggle-all');
  const toggles = [btnStats, btnAffi, btnRoles];

  const syncButtons = () => {
      toggles.forEach((btn, i) => {
          const on = overlayDiv.classList.contains(targetClasses[i]);
          btn.classList.toggle('active', on);
          btn.setAttribute('aria-pressed', String(on));
      });
      const allActive = targetClasses.every(c => overlayDiv.classList.contains(c));
      // A plain action, not a toggle: turns everything on, or off once it is all on.
      btnAll.classList.toggle('active', allActive);
      btnAll.textContent = allActive ? 'Clear' : 'All';
  };

  toggles.forEach((btn, i) => {
      btn.onclick = () => {
          overlayDiv.classList.toggle(targetClasses[i]);
          syncButtons();
      };
  });

  btnAll.onclick = () => {
      const anyMissing = targetClasses.some(c => !overlayDiv.classList.contains(c));
      targetClasses.forEach(c => overlayDiv.classList.toggle(c, anyMissing));
      syncButtons();
  };

  syncButtons();

  toggles.forEach(btn => buttonBar.appendChild(btn));
  buttonBar.appendChild(btnAll);

  // Find collection date for this repo or fallback to latest across all
  const displayDate = (matchingRepo && matchingRepo.date_generated) ? matchingRepo.date_generated : latestDate;

  overlayDiv.appendChild(toggle);
  overlayDiv.appendChild(header);
  overlayDiv.appendChild(buttonBar);
  overlayDiv.appendChild(contentDiv);

  // Create dynamic footer
  const footer = document.createElement('div');
  footer.className = 'affi-footer';
  
  const footerLink = (href, text) => {
      const a = document.createElement('a');
      a.href = href;
      a.target = '_blank';
      a.className = 'affi-footer-link';
      a.textContent = text;
      return a;
  };

  // Legend for the activity numbers, only while they are shown
  const legend = document.createElement('div');
  legend.className = 'affi-footer-legend';
  legend.textContent = 'Activity is commits / PR comments, in this repo and in all Kubernetes repos.';
  footer.appendChild(legend);

  // Combined sources line
  const sourcesContainer = document.createElement('div');
  sourcesContainer.className = 'affi-footer-sources';
  sourcesContainer.appendChild(document.createTextNode('From '));
  sourcesContainer.appendChild(footerLink('https://k8s.devstats.cncf.io', 'DevStats'));
  sourcesContainer.appendChild(document.createTextNode(', '));
  sourcesContainer.appendChild(footerLink('https://github.com/cncf/gitdm', 'gitdm'));
  sourcesContainer.appendChild(document.createTextNode(' and '));
  sourcesContainer.appendChild(footerLink('https://github.com/kubernetes/community/blob/master/sigs.yaml', 'sigs.yaml'));
  sourcesContainer.appendChild(document.createTextNode(`, collected ${displayDate || 'on an unknown date'}. `));
  sourcesContainer.appendChild(footerLink('https://github.com/SergeyKanzhelev/affi', 'Update the data'));
  footer.appendChild(sourcesContainer);

  overlayDiv.appendChild(footer);

  container.appendChild(overlayDiv);
  return overlayDiv;
}

window.renderAffiOverlay = renderAffiOverlay;
