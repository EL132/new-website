/** Physical sections take precedence over the project represented by a prop. */
export function sectionForObject(object, ids) {
    for (let current = object; current; current = current.parent) {
        if (ids.has(current.userData?.section)) return current.userData.section;
    }
    return null;
}

export function sectionAtPoint(point, areas) {
    return areas.find(({ bounds: [left, right, back, front] }) =>
        point.x >= left && point.x <= right && point.z >= back && point.z <= front
    )?.id || null;
}

export function sectionForHit(event, areas, ids) {
    return sectionForObject(event.object, ids) || sectionAtPoint(event.point, areas);
}
