// Frontend logic: loads data.json and renders the tree.
// The Airtable token lives only in CI; the browser only ever sees static data.

const safeUrl = (url) => {
  try {
    const u = new URL(url, window.location.origin);
    return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
  } catch (e) {
    return '';
  }
};

const processDataFromTreeDynamic = (data) => {
  let hierarchy = {};
  data.forEach((item) => {
    const { tierOne, tierTwo, tierThree, tierFour } = item;
    if (tierOne && tierOne !== '---') {
      if (!hierarchy[tierOne]) hierarchy[tierOne] = {};
      if (tierTwo && tierTwo !== '---') {
        if (!hierarchy[tierOne][tierTwo]) hierarchy[tierOne][tierTwo] = {};
        if (tierThree && tierThree !== '---') {
          if (!hierarchy[tierOne][tierTwo][tierThree]) hierarchy[tierOne][tierTwo][tierThree] = {};
          if (tierFour && tierFour !== '---') {
            hierarchy[tierOne][tierTwo][tierThree][tierFour] = item;
          }
        }
      }
    }
  });
  return hierarchy;
};

const wrapLinesInSpans = (element) => {
  const textNodes = [];

  const findTextNodes = (node) => {
    if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
      textNodes.push(node);
    } else {
      node.childNodes.forEach(findTextNodes);
    }
  };

  findTextNodes(element);

  textNodes.forEach((textNode) => {
    if (textNode.parentNode) {
      const span = document.createElement('span');
      span.className = 'fade-in-line';
      span.textContent = textNode.textContent;
      textNode.parentNode.replaceChild(span, textNode);
    }
  });
};

const populateColumn = (data, columnId, parentItem = {}) => {
  const column = document.querySelector(`#${columnId}`);
  column.innerHTML = '';

  Object.keys(data).forEach((item) => {
    if (!item) return;

    let listItem = document.createElement('li');

    if (columnId === 'column4') {
      listItem.classList.add('temporary-highlight', 'no-hover');

      const contentContainer = document.createElement('div');
      contentContainer.className = 'preserve-line-breaks';

      // Sanitize Airtable HTML before rendering (stored-XSS protection).
      if (window.DOMPurify) {
        contentContainer.innerHTML = window.DOMPurify.sanitize(item, { USE_PROFILES: { html: true } });
      } else {
        // Fail safe: if the sanitizer did not load, render as plain text only.
        contentContainer.textContent = item;
      }

      Array.from(contentContainer.getElementsByTagName('a')).forEach((link) => {
        link.style.display = 'inline';
      });

      listItem.appendChild(contentContainer);
      wrapLinesInSpans(contentContainer);

      if (data[item].media && data[item].media.length > 0) {
        data[item].media.forEach((file) => {
          if (file.type && file.type.startsWith('image/')) {
            let img = document.createElement('img');
            img.src = safeUrl(file.url);
            img.classList.add('center');
            img.alt = 'Media content';
            listItem.appendChild(img);
          } else if (file.type === 'application/pdf') {
            let pdfLink = document.createElement('a');
            pdfLink.href = safeUrl(file.url);
            pdfLink.target = '_blank';
            pdfLink.rel = 'noopener noreferrer';
            pdfLink.textContent = 'View PDF';
            pdfLink.classList.add('pdf-link');
            listItem.appendChild(pdfLink);
          }
        });
      }
    } else {
      // Category labels are plain text; textContent avoids HTML injection.
      listItem.textContent = item;
    }

    Object.keys(parentItem).forEach((key) => {
      listItem.dataset[key] = parentItem[key];
    });

    let tierLevel = columnId.charAt(columnId.length - 1);
    listItem.dataset[`tier${tierLevel}`] = item;

    const hasNestedItems = Object.keys(data[item]).length !== 0;

    if (hasNestedItems) {
      listItem.classList.add('clickable', 'body-text');
      listItem.addEventListener('click', function () {
        resetStyles();
        highlightRabbitHole(columnId, listItem);
        let nextColumnId = `column${parseInt(tierLevel) + 1}`;
        populateColumn(data[item], nextColumnId, listItem.dataset);
        for (let i = parseInt(tierLevel) + 2; i <= 4; i++) {
          document.querySelector(`#column${i}`).innerHTML = '';
        }
      });
    } else {
      listItem.classList.add('body-text', 'no-hover');
    }

    column.appendChild(listItem);

    if (columnId === 'column4') {
      animateLines(listItem);
    }
  });

  if (columnId !== 'column4') {
    animateClickableItems(column);
  }

  attachSlideFrameToLinks();
};

const initializeAppFromTreeDynamic = (treeDynamic) => {
  try {
    const hierarchy = processDataFromTreeDynamic(treeDynamic);
    populateColumn(hierarchy, 'column1');
  } catch (error) {
    console.error('Error processing treeDynamic:', error);
    showLoadError('Failed to load the data. Please try again later.');
  }
};

const animateLines = (element) => {
  const lines = element.querySelectorAll('.fade-in-line');
  lines.forEach((line, index) => {
    setTimeout(() => {
      line.classList.add('active');
    }, index * 100);
  });
};

const highlightRabbitHole = (columnId, item) => {
  resetStyles();
  item.classList.add('activated-item');
  item.classList.remove('body-text');

  let colNum = parseInt(columnId.charAt(columnId.length - 1));
  for (let i = colNum - 1; i >= 1; i--) {
    let prevColumn = document.querySelector(`#column${i}`);
    let prevItems = prevColumn.querySelectorAll('li');

    prevItems.forEach((prevItem) => {
      if (prevItem.textContent === item.dataset[`tier${i}`]) {
        prevItem.classList.add('activated-item');
        prevItem.classList.remove('body-text');
      }
    });
  }
};

const resetStyles = () => {
  document.querySelectorAll('.column li').forEach((li) => {
    li.classList.remove('activated-item', 'temporary-highlight');
    li.classList.add('body-text');
  });
};

const animateClickableItems = (column) => {
  const clickableItems = column.querySelectorAll('li.clickable');
  clickableItems.forEach((item, index) => {
    setTimeout(() => {
      item.classList.add('temporary-highlight');
      setTimeout(() => {
        item.classList.remove('temporary-highlight');
      }, 1000);
    }, index * 200);
  });
};

const showLoadError = (message) => {
  const msg = document.createElement('div');
  msg.className = 'body-text';
  msg.textContent = message;
  document.getElementById('column1').appendChild(msg);
};

const container = document.querySelector('.container');
container.addEventListener('wheel', (event) => {
  if (!event.deltaY) return;

  const lastColumn = document.querySelector('#column4');
  const rect = lastColumn.getBoundingClientRect();
  const isOverLastColumn =
    event.clientX > rect.left &&
    event.clientX < rect.right &&
    event.clientY > rect.top &&
    event.clientY < rect.bottom;

  if (isOverLastColumn) return;

  event.preventDefault();
  container.scrollLeft += event.deltaY * 2;
}, { passive: false });

// Load the static data and initialize the app.
fetch('data.json', { cache: 'no-cache' })
  .then((res) => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  })
  .then((treeDynamic) => initializeAppFromTreeDynamic(treeDynamic))
  .catch((error) => {
    console.error('Error loading data:', error);
    showLoadError('Failed to load the data. Please try again later.');
  });
